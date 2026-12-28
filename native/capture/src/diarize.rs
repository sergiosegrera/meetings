//! Tells the speakers of a live track apart, with NVIDIA's NeMo-Speech.cpp.
//!
//! stdin: 16 kHz mono 16-bit LE samples
//! stdout: a line of JSON each time it has heard more: how far it is, in seconds, and
//! the segments of the last minute. Earlier ones no longer change.

use std::{
    error::Error,
    ffi::{CStr, CString, c_char, c_int, c_void},
    io::{Read, Write},
    path::Path,
    ptr::{null, null_mut},
};

use crate::{library::load, resample::RATE};

/// Seconds of segments that are repeated on each line.
const RECENT: f64 = 60.0;

// These mirror nemo_speech/diar.h 0.4.0.
#[repr(C)]
struct ModelConfig {
    size: usize,
    model_path: *const c_char,
    gpu: i32,
    preset: *const c_char,
    /// Zero or less keeps the default.
    geometry: [i32; 6],
}

#[repr(C)]
#[derive(Clone, Default)]
struct Segment {
    start: f64,
    end: f64,
    speaker: i32,
}

type Create = unsafe extern "C" fn(*const ModelConfig, *mut *mut c_void) -> c_int;
type SecondsPerFrame = unsafe extern "C" fn(*const c_void) -> f64;
type Open = unsafe extern "C" fn(*mut c_void, *mut *mut c_void) -> c_int;
type Push = unsafe extern "C" fn(*mut c_void, *const f32, usize, i32) -> c_int;
type Finish = unsafe extern "C" fn(*mut c_void) -> c_int;
type FrameCount = unsafe extern "C" fn(*const c_void) -> i64;
type Segments =
    unsafe extern "C" fn(*const c_void, *const c_void, *mut Segment, usize, *mut usize) -> c_int;
type Free = unsafe extern "C" fn(*mut c_void);
type LastError = unsafe extern "C" fn() -> *const c_char;

pub fn run(library: &str, model: &str) -> Result<(), Box<dyn Error>> {
    let path = CString::new(model)?;
    // Sound as long as the library is the release that `bun run setup` pins.
    unsafe {
        let library = load(Path::new(library))?;
        let last_error = *library.get::<LastError>(b"nemo_speech_asr_last_error\0")?;
        let check = |status: c_int| match status {
            0 => Ok(()),
            _ => {
                let message = last_error();
                Err(if message.is_null() {
                    format!("error {status}")
                } else {
                    CStr::from_ptr(message).to_string_lossy().into_owned()
                })
            }
        };

        let create = library.get::<Create>(b"nemo_speech_diar_create\0")?;
        let mut model = null_mut();
        let mut load_on = |gpu| {
            let config = ModelConfig {
                size: size_of::<ModelConfig>(),
                model_path: path.as_ptr(),
                gpu,
                preset: null(),
                geometry: [0, 0, -1, 0, 0, 0],
            };
            check(create(&config, &mut model))
        };
        // -1 is the CPU.
        load_on(0).or_else(|_| load_on(-1))?;
        let seconds_per_frame =
            library.get::<SecondsPerFrame>(b"nemo_speech_diar_seconds_per_frame\0")?(model);
        let mut stream = null_mut();
        check(library.get::<Open>(b"nemo_speech_diar_stream_open\0")?(
            model,
            &mut stream,
        ))?;

        let push = library.get::<Push>(b"nemo_speech_diar_stream_push_f32\0")?;
        let finish = library.get::<Finish>(b"nemo_speech_diar_stream_finish\0")?;
        let frame_count = library.get::<FrameCount>(b"nemo_speech_diar_frame_count\0")?;
        let segments = library.get::<Segments>(b"nemo_speech_diar_segments\0")?;

        let mut stdin = std::io::stdin().lock();
        let mut stdout = std::io::stdout().lock();
        let mut bytes = Vec::new();
        let mut buffer = vec![0; RATE as usize * 2];
        let mut reported = 0;
        loop {
            let read = stdin.read(&mut buffer)?;
            bytes.extend_from_slice(&buffer[..read]);
            let samples: Vec<f32> = bytes
                .chunks_exact(2)
                .map(|b| i16::from_le_bytes([b[0], b[1]]) as f32 / 32768.0)
                .collect();
            bytes.drain(..samples.len() * 2);
            if read == 0 {
                check(finish(stream))?;
            } else {
                check(push(stream, samples.as_ptr(), samples.len(), RATE as i32))?;
            }

            let frames = frame_count(stream);
            if frames > reported {
                reported = frames;
                let until = frames as f64 * seconds_per_frame;
                let mut count = 0;
                check(segments(stream, null(), null_mut(), 0, &mut count))?;
                let mut found = vec![Segment::default(); count];
                check(segments(
                    stream,
                    null(),
                    found.as_mut_ptr(),
                    count,
                    &mut count,
                ))?;
                writeln!(stdout, "{}", to_json(until, &found))?;
                stdout.flush()?;
            }
            if read == 0 {
                // Metal aborts the process if they are still there when it exits.
                library.get::<Free>(b"nemo_speech_diar_stream_close\0")?(stream);
                library.get::<Free>(b"nemo_speech_diar_destroy\0")?(model);
                return Ok(());
            }
        }
    }
}

fn to_json(until: f64, segments: &[Segment]) -> String {
    let recent: Vec<String> = segments
        .iter()
        .filter(|s| s.end > until - RECENT)
        .map(|s| {
            format!(
                r#"{{"start":{:.3},"end":{:.3},"speaker":"{}"}}"#,
                s.start, s.end, s.speaker
            )
        })
        .collect();
    format!(
        r#"{{"until":{until:.3},"segments":[{}]}}"#,
        recent.join(",")
    )
}
