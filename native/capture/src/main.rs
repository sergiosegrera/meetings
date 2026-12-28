//! Records the microphone and the system audio as two 16 kHz mono tracks. What the
//! microphone hears of the system audio from the speakers is removed.
//!
//! stdout: frames of [track: u8][byte length: u32 LE][16-bit LE samples]
//! stderr: one "<track>\t<message>" line when a track fails ("" when it recovers)
//!
//! `capture transcribe <folder> <model> <projector>` turns speech into text instead, and
//! `capture diarize <library> <model>` tells speakers apart. `capture permissions [track]`
//! prints what the app may record, after asking for that track.
//!
//! In every case it ends when stdin closes, so nothing outlives the app, even if it crashes.

mod diarize;
mod echo;
mod library;
mod permissions;
mod resample;
mod transcribe;

use std::{
    io::{Read, Write},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    thread,
    time::{Duration, Instant},
};

use cpal::{
    Data, Device, DeviceId, SampleFormat, Stream,
    traits::{DeviceTrait, HostTrait, StreamTrait},
};
use echo::EchoRemover;
use resample::{RATE, Resampler};

const TICK: Duration = Duration::from_millis(50);
const DEVICE_CHECK: Duration = Duration::from_secs(1);
/// How far a track may stray from the clock before it is corrected.
const SLACK: u64 = RATE as u64 / 2;

#[derive(Clone, Copy, PartialEq)]
enum Source {
    Microphone = 0,
    System = 1,
}

struct Open {
    device: DeviceId,
    resampler: Resampler,
    _stream: Stream,
}

struct Track {
    source: Source,
    open: Option<Open>,
    captured: Arc<Mutex<Vec<f32>>>,
    failed: Arc<AtomicBool>,
    written: u64,
    message: String,
}

impl Track {
    fn new(source: Source) -> Self {
        Self {
            source,
            open: None,
            captured: Arc::default(),
            failed: Arc::default(),
            written: 0,
            message: String::new(),
        }
    }

    /// Follows the default device, which changes when headphones are plugged in.
    fn follow_default_device(&mut self, host: &cpal::Host) {
        let result = self.reopen_if_needed(host);
        let message = result.err().unwrap_or_default();
        if message != self.message {
            eprintln!("{}\t{}", self.source as u8, message.replace('\n', " "));
            self.message = message;
        }
    }

    fn reopen_if_needed(&mut self, host: &cpal::Host) -> Result<(), String> {
        let device = match self.source {
            Source::Microphone => host.default_input_device(),
            Source::System => host.default_output_device(),
        }
        .ok_or("no audio device")?;
        let id = device.id().map_err(|e| e.to_string())?;
        let failed = self.failed.swap(false, Ordering::Relaxed);
        if !failed && self.open.as_ref().is_some_and(|open| open.device == id) {
            return Ok(());
        }
        self.open = None;
        self.captured.lock().unwrap().clear();
        let (stream, rate) = self.start(&device).map_err(|e| e.to_string())?;
        self.open = Some(Open {
            device: id,
            resampler: Resampler::new(rate),
            _stream: stream,
        });
        Ok(())
    }

    fn start(&self, device: &Device) -> Result<(Stream, u32), cpal::Error> {
        let config = match self.source {
            Source::Microphone => device.default_input_config()?,
            Source::System => device.default_loopback_config()?,
        };
        let channels = config.channels() as usize;
        let captured = self.captured.clone();
        let on_data = move |data: &Data, _: &_| {
            let mut out = captured.lock().unwrap();
            match data.sample_format() {
                SampleFormat::F32 => mix(data.as_slice::<f32>(), channels, &mut out, |s| s),
                SampleFormat::I16 => mix(data.as_slice::<i16>(), channels, &mut out, |s| {
                    s as f32 / 32768.0
                }),
                SampleFormat::I32 => mix(data.as_slice::<i32>(), channels, &mut out, |s| {
                    s as f32 / 2147483648.0
                }),
                _ => {}
            }
        };
        let failed = self.failed.clone();
        let on_error = move |_| failed.store(true, Ordering::Relaxed);
        let format = config.sample_format();
        if !matches!(
            format,
            SampleFormat::F32 | SampleFormat::I16 | SampleFormat::I32
        ) {
            return Err(cpal::ErrorKind::UnsupportedConfig.into());
        }
        let rate = config.sample_rate();
        let timeout = Some(Duration::from_secs(5));
        let stream = match self.source {
            Source::Microphone => {
                device.build_input_stream_raw(config.into(), format, on_data, on_error, timeout)?
            }
            Source::System => device.build_loopback_stream_raw(
                config.into(),
                format,
                on_data,
                on_error,
                timeout,
            )?,
        };
        stream.start()?;
        Ok((stream, rate))
    }

    /// The samples since the last call, held to the clock: Windows sends nothing
    /// while the system is silent, and either device can drop out or drift.
    fn take(&mut self, now: u64) -> Vec<f32> {
        let captured = std::mem::take(&mut *self.captured.lock().unwrap());
        let mut out = Vec::new();
        if let Some(open) = &mut self.open {
            open.resampler.process(&captured, &mut out);
        }
        let total = self.written + out.len() as u64;
        if total + SLACK < now {
            let missing = (now - SLACK / 4 - total) as usize;
            out.splice(0..0, std::iter::repeat_n(0.0, missing));
        } else if total > now + SLACK {
            out.truncate(out.len().saturating_sub((total - now) as usize));
        }
        self.written += out.len() as u64;
        out
    }
}

fn mix<T: Copy>(data: Option<&[T]>, channels: usize, out: &mut Vec<f32>, to_f32: fn(T) -> f32) {
    for frame in data.unwrap_or_default().chunks_exact(channels) {
        out.push(frame.iter().map(|s| to_f32(*s)).sum::<f32>() / channels as f32);
    }
}

fn write_frame(out: &mut impl Write, track: u8, samples: &[f32]) -> std::io::Result<()> {
    out.write_all(&[track])?;
    out.write_all(&(samples.len() as u32 * 2).to_le_bytes())?;
    let bytes: Vec<u8> = samples
        .iter()
        .flat_map(|s| ((s.clamp(-1.0, 1.0) * 32767.0) as i16).to_le_bytes())
        .collect();
    out.write_all(&bytes)
}

/// Set once stdin closes.
fn watch_stdin() -> Arc<AtomicBool> {
    let stopped = Arc::new(AtomicBool::new(false));
    let stop = stopped.clone();
    thread::spawn(move || {
        let _ = std::io::stdin().read_to_end(&mut Vec::new());
        stop.store(true, Ordering::Relaxed);
    });
    stopped
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.split_first() {
        Some((first, [library, model])) if first == "diarize" => diarize::run(library, model)?,
        Some((first, [folder, model, projector])) if first == "transcribe" => {
            transcribe::run(folder, model, projector)?
        }
        Some((first, rest)) if first == "permissions" => {
            permissions::run(rest.first().map(String::as_str))?
        }
        _ => record()?,
    }
    Ok(())
}

fn record() -> std::io::Result<()> {
    let stopped = watch_stdin();

    let host = cpal::default_host();
    let mut microphone = Track::new(Source::Microphone);
    let mut system = Track::new(Source::System);
    let mut echo = EchoRemover::new();
    let mut stdout = std::io::stdout().lock();
    let started = Instant::now();
    let mut checked: Option<Instant> = None;

    while !stopped.load(Ordering::Relaxed) {
        if checked.is_none_or(|at| at.elapsed() >= DEVICE_CHECK) {
            for track in [&mut microphone, &mut system] {
                track.follow_default_device(&host);
            }
            checked = Some(Instant::now());
        }
        thread::sleep(TICK);
        let now = started.elapsed().as_millis() as u64 * RATE as u64 / 1000;
        let heard = system.take(now);
        let spoken = echo.process(&heard, &microphone.take(now));
        for (source, samples) in [(Source::Microphone, spoken), (Source::System, heard)] {
            if !samples.is_empty() {
                write_frame(&mut stdout, source as u8, &samples)?;
            }
        }
        stdout.flush()?;
    }
    Ok(())
}
