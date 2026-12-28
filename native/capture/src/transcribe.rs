//! Transcribes chunks of speech with llama.cpp, one after the other.
//!
//! stdin: requests of [prompt length: u32 LE][audio length: u32 LE][prompt][16 kHz mono 16-bit LE samples]
//! stdout: answers of [0, or 1 for an error: u8][length: u32 LE][text]

use std::{
    error::Error,
    ffi::{CStr, CString, c_char, c_int, c_void},
    io::{ErrorKind, Read, Write},
    path::Path,
    ptr::{null, null_mut},
};

use crate::library::{Library, load};

const MAX_TOKENS: usize = 512;
const ERROR_LEVEL: c_int = 4;

// These mirror llama.h and mtmd.h of the release that `bun run setup` pins.
#[repr(C)]
#[derive(Clone, Copy)]
struct ModelParams {
    devices: *mut c_void,
    tensor_buft_overrides: *const c_void,
    n_gpu_layers: i32,
    split_mode: c_int,
    load_mode: c_int,
    lazy_mode: c_int,
    main_gpu: i32,
    tensor_split: *const f32,
    progress_callback: *const c_void,
    progress_callback_user_data: *mut c_void,
    kv_overrides: *const c_void,
    flags: [bool; 6],
}

#[repr(C)]
#[derive(Clone, Copy)]
struct ContextParams {
    n_ctx: u32,
    n_batch: u32,
    n_ubatch: u32,
    n_seq_max: u32,
    n_rs_seq: u32,
    n_outputs_max: u32,
    n_outputs_max_per_seq: u32,
    n_threads: i32,
    n_threads_batch: i32,
    /// Context, rope scaling, pooling, attention and flash attention.
    types: [c_int; 5],
    rope_and_yarn: [f32; 6],
    yarn_orig_ctx: u32,
    cb_eval: *const c_void,
    cb_eval_user_data: *mut c_void,
    cache_types: [c_int; 3],
    moe_cache_size: usize,
    moe_cache_cpu_share: f32,
    moe_cache_host_size: usize,
    kv_offload_dir: *const c_char,
    abort_callback: *const c_void,
    abort_callback_data: *mut c_void,
    flags: [bool; 6],
    samplers: *mut c_void,
    n_samplers: usize,
    ctx_other: *mut c_void,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct AudioParams {
    use_gpu: bool,
    device: *mut c_void,
    print_timings: bool,
    n_threads: c_int,
    image_marker: *const c_char,
    media_marker: *const c_char,
    flash_attn_type: c_int,
    warmup: bool,
    image_min_tokens: c_int,
    image_max_tokens: c_int,
    cb_eval: *const c_void,
    cb_eval_user_data: *mut c_void,
    batch_max_tokens: i32,
    progress_callback: *const c_void,
    progress_callback_user_data: *mut c_void,
}

#[repr(C)]
#[derive(Clone, Copy)]
struct Batch {
    n_tokens: i32,
    token: *mut i32,
    embd: *mut f32,
    pos: *mut i32,
    n_seq_id: *mut i32,
    seq_id: *mut *mut i32,
    logits: *mut i8,
}

#[repr(C)]
struct InputText {
    text: *const c_char,
    text_len: usize,
    add_special: bool,
    parse_special: bool,
}

struct Libraries {
    ggml: Library,
    llama: Library,
    mtmd: Library,
}

type Ptr = *mut c_void;
type Log = unsafe extern "C" fn(c_int, *const c_char, Ptr);

/// Looks up functions and keeps them as fields of a struct.
macro_rules! functions {
    ($name:ident { $($field:ident: $library:ident $symbol:literal fn($($arg:ty),*) $(-> $ret:ty)?,)* }) => {
        struct $name { $($field: unsafe extern "C" fn($($arg),*) $(-> $ret)?,)* }

        impl $name {
            unsafe fn find(libraries: &Libraries) -> Result<Self, libloading::Error> {
                unsafe { Ok(Self { $($field: *libraries.$library.get(concat!($symbol, "\0").as_bytes())?,)* }) }
            }
        }
    };
}

functions!(Api {
    load_backends: ggml "ggml_backend_load_all_from_path" fn(*const c_char),
    log_set: llama "llama_log_set" fn(Log, Ptr),
    model_params: llama "llama_model_default_params" fn() -> ModelParams,
    context_params: llama "llama_context_default_params" fn() -> ContextParams,
    load_model: llama "llama_model_load_from_file" fn(*const c_char, ModelParams) -> Ptr,
    free_model: llama "llama_model_free" fn(Ptr),
    new_context: llama "llama_init_from_model" fn(Ptr, ContextParams) -> Ptr,
    free_context: llama "llama_free" fn(Ptr),
    vocab: llama "llama_model_get_vocab" fn(Ptr) -> *const c_void,
    memory: llama "llama_get_memory" fn(Ptr) -> Ptr,
    clear_memory: llama "llama_memory_clear" fn(Ptr, bool),
    greedy: llama "llama_sampler_init_greedy" fn() -> Ptr,
    free_sampler: llama "llama_sampler_free" fn(Ptr),
    sample: llama "llama_sampler_sample" fn(Ptr, Ptr, i32) -> i32,
    is_end: llama "llama_vocab_is_eog" fn(*const c_void, i32) -> bool,
    to_piece: llama "llama_token_to_piece" fn(*const c_void, i32, *mut c_char, i32, i32, bool) -> i32,
    batch: llama "llama_batch_get_one" fn(*mut i32, i32) -> Batch,
    decode: llama "llama_decode" fn(Ptr, Batch) -> i32,
    audio_log_set: mtmd "mtmd_helper_log_set" fn(Log, Ptr),
    marker: mtmd "mtmd_default_marker" fn() -> *const c_char,
    audio_params: mtmd "mtmd_context_params_default" fn() -> AudioParams,
    new_audio: mtmd "mtmd_init_from_file" fn(*const c_char, Ptr, AudioParams) -> Ptr,
    free_audio: mtmd "mtmd_free" fn(Ptr),
    new_bitmap: mtmd "mtmd_bitmap_init_from_audio" fn(usize, *const f32) -> Ptr,
    free_bitmap: mtmd "mtmd_bitmap_free" fn(Ptr),
    new_chunks: mtmd "mtmd_input_chunks_init" fn() -> Ptr,
    free_chunks: mtmd "mtmd_input_chunks_free" fn(Ptr),
    tokenize: mtmd "mtmd_tokenize" fn(Ptr, Ptr, *const InputText, *const Ptr, usize) -> i32,
    eval: mtmd "mtmd_helper_eval_chunks" fn(Ptr, Ptr, Ptr, i32, i32, i32, bool, *mut i32) -> i32,
});

unsafe extern "C" fn log_errors(level: c_int, text: *const c_char, _: Ptr) {
    if level == ERROR_LEVEL && !text.is_null() {
        eprint!("{}", unsafe { CStr::from_ptr(text) }.to_string_lossy());
    }
}

struct Transcriber {
    api: Api,
    model: Ptr,
    context: Ptr,
    audio: Ptr,
    sampler: Ptr,
    vocab: *const c_void,
    n_batch: i32,
    // Last, so that they are still there while the rest is freed.
    _libraries: Libraries,
}

impl Transcriber {
    unsafe fn new(folder: &Path, model: &str, projector: &str) -> Result<Self, Box<dyn Error>> {
        let open = |name: &str| {
            let file = if cfg!(windows) {
                format!("{name}.dll")
            } else {
                format!("lib{name}.1.dylib")
            };
            unsafe { load(&folder.join(file)) }
        };
        let libraries = Libraries {
            ggml: open("ggml")?,
            llama: open("llama")?,
            mtmd: open("mtmd")?,
        };
        unsafe {
            let api = Api::find(&libraries)?;
            (api.log_set)(log_errors, null_mut());
            (api.audio_log_set)(log_errors, null_mut());
            let folder = CString::new(folder.to_str().ok_or("the folder isn't UTF-8")?)?;
            (api.load_backends)(folder.as_ptr());

            let mut transcriber = Self {
                api,
                model: null_mut(),
                context: null_mut(),
                audio: null_mut(),
                sampler: null_mut(),
                vocab: null(),
                n_batch: 0,
                _libraries: libraries,
            };
            let (model, projector) = (CString::new(model)?, CString::new(projector)?);
            if !transcriber.load(&model, &projector, true) {
                transcriber.free();
                if !transcriber.load(&model, &projector, false) {
                    return Err("the model can't be loaded".into());
                }
            }
            Ok(transcriber)
        }
    }

    unsafe fn load(&mut self, model: &CStr, projector: &CStr, gpu: bool) -> bool {
        let api = &self.api;
        unsafe {
            let mut params = (api.model_params)();
            if !gpu {
                params.n_gpu_layers = 0;
            }
            self.model = (api.load_model)(model.as_ptr(), params);
            if self.model.is_null() {
                return false;
            }
            let mut params = (api.context_params)();
            params.n_ctx = 0; // the model's own
            self.n_batch = params.n_batch as i32;
            self.context = (api.new_context)(self.model, params);
            let mut params = (api.audio_params)();
            params.use_gpu = gpu;
            params.print_timings = false;
            self.audio = (api.new_audio)(projector.as_ptr(), self.model, params);
            self.sampler = (api.greedy)();
            self.vocab = (api.vocab)(self.model);
        }
        !self.context.is_null() && !self.audio.is_null()
    }

    unsafe fn transcribe(&self, prompt: &str, samples: &[f32]) -> Result<String, String> {
        let api = &self.api;
        unsafe {
            let marker = CStr::from_ptr((api.marker)()).to_string_lossy();
            let text = CString::new(format!("{marker}{prompt}")).map_err(|e| e.to_string())?;
            let text = InputText {
                text_len: text.as_bytes().len(),
                text: text.as_ptr(),
                add_special: true,
                parse_special: true,
            };
            (api.clear_memory)((api.memory)(self.context), true);
            let bitmap = (api.new_bitmap)(samples.len(), samples.as_ptr());
            let chunks = (api.new_chunks)();
            let mut status = (api.tokenize)(self.audio, chunks, &text, &bitmap, 1);
            if status == 0 {
                let mut position = 0;
                status = (api.eval)(
                    self.audio,
                    self.context,
                    chunks,
                    0,
                    0,
                    self.n_batch,
                    true,
                    &mut position,
                );
            }
            (api.free_chunks)(chunks);
            (api.free_bitmap)(bitmap);
            if status != 0 {
                return Err(format!("the audio can't be read ({status})"));
            }

            let mut bytes = Vec::new();
            for _ in 0..MAX_TOKENS {
                let mut token = (api.sample)(self.sampler, self.context, -1);
                if (api.is_end)(self.vocab, token) {
                    break;
                }
                let mut piece = [0u8; 256];
                let length = (api.to_piece)(
                    self.vocab,
                    token,
                    piece.as_mut_ptr().cast(),
                    piece.len() as i32,
                    0,
                    false,
                );
                bytes.extend_from_slice(&piece[..length.max(0) as usize]);
                let status = (api.decode)(self.context, (api.batch)(&mut token, 1));
                if status != 0 {
                    return Err(format!("the model stopped ({status})"));
                }
            }
            Ok(String::from_utf8_lossy(&bytes).trim().to_owned())
        }
    }

    fn free(&mut self) {
        let api = &self.api;
        for (pointer, free) in [
            (&mut self.sampler, api.free_sampler),
            (&mut self.audio, api.free_audio),
            (&mut self.context, api.free_context),
            (&mut self.model, api.free_model),
        ] {
            if !pointer.is_null() {
                unsafe { free(*pointer) };
                *pointer = null_mut();
            }
        }
    }
}

impl Drop for Transcriber {
    fn drop(&mut self) {
        // Metal aborts the process if they are still there when it exits.
        self.free();
    }
}

pub fn run(folder: &str, model: &str, projector: &str) -> Result<(), Box<dyn Error>> {
    // Sound as long as the libraries are the release that `bun run setup` pins.
    let transcriber = unsafe { Transcriber::new(Path::new(folder), model, projector)? };
    let mut stdin = std::io::stdin().lock();
    let mut stdout = std::io::stdout().lock();
    loop {
        let mut header = [0; 8];
        match stdin.read_exact(&mut header) {
            Err(error) if error.kind() == ErrorKind::UnexpectedEof => return Ok(()),
            result => result?,
        }
        let length = |at: usize| u32::from_le_bytes(header[at..at + 4].try_into().unwrap());
        let mut prompt = vec![0; length(0) as usize];
        stdin.read_exact(&mut prompt)?;
        let mut audio = vec![0; length(4) as usize];
        stdin.read_exact(&mut audio)?;
        let samples: Vec<f32> = audio
            .chunks_exact(2)
            .map(|b| i16::from_le_bytes([b[0], b[1]]) as f32 / 32768.0)
            .collect();
        let result = unsafe { transcriber.transcribe(&String::from_utf8(prompt)?, &samples) };
        let failed = result.is_err();
        let text = result.unwrap_or_else(|error| error);
        stdout.write_all(&[failed as u8])?;
        stdout.write_all(&(text.len() as u32).to_le_bytes())?;
        stdout.write_all(text.as_bytes())?;
        stdout.flush()?;
    }
}
