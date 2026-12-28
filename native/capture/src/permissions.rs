//! Whether macOS lets the app record the microphone and the system audio.
//!
//! There is no public way to ask about the system audio: without permission it is just
//! silent. So this uses TCC, the system's own library for it, and answers "unknown" if a
//! macOS version changes it. macOS counts this helper as part of the app that started it.

/// Prints what is allowed, as "<microphone>\t<system audio>", each of them "granted",
/// "denied", "ask" (not decided yet) or "unknown". Asks for one of them first if told to,
/// which takes until the user answers.
pub fn run(ask: Option<&str>) -> Result<(), Box<dyn std::error::Error>> {
    if let Some(track) = ask {
        system::ask(track.parse()?);
    }
    println!("{}\t{}", system::status(0), system::status(1));
    Ok(())
}

#[cfg(target_os = "macos")]
mod system {
    use std::{
        ffi::{c_int, c_void},
        ptr::null,
        sync::{atomic::Ordering, mpsc},
        time::Duration,
    };

    use block2::{Block, RcBlock};
    use libloading::{Library, Symbol};
    use objc2_core_foundation::CFString;

    /// By track.
    const SERVICES: [&str; 2] = ["kTCCServiceMicrophone", "kTCCServiceAudioCapture"];
    const TCC: &str = "/System/Library/PrivateFrameworks/TCC.framework/TCC";

    type Preflight = unsafe extern "C" fn(&CFString, *const c_void) -> c_int;
    type Request = unsafe extern "C" fn(&CFString, *const c_void, &Block<dyn Fn(u8)>);

    pub fn status(track: usize) -> &'static str {
        let service = CFString::from_static_str(SERVICES[track]);
        let answer = unsafe {
            Library::new(TCC).and_then(|tcc| {
                let preflight: Symbol<Preflight> = tcc.get(b"TCCAccessPreflight")?;
                Ok(preflight(&service, null()))
            })
        };
        match answer {
            Ok(0) => "granted",
            Ok(1) => "denied",
            Ok(2) => "ask",
            _ => "unknown",
        }
    }

    /// Returns once the user answered, which is right away if they did before.
    pub fn ask(track: usize) {
        let service = CFString::from_static_str(SERVICES[track]);
        let (answered, answer) = mpsc::channel();
        let block = RcBlock::new(move |_granted: u8| {
            let _ = answered.send(());
        });
        let stopped = crate::watch_stdin();
        unsafe {
            let Ok(tcc) = Library::new(TCC) else { return };
            let Ok(request) = tcc.get::<Request>(b"TCCAccessRequest") else {
                return;
            };
            request(&service, null(), &block);
            while !stopped.load(Ordering::Relaxed)
                && answer.recv_timeout(Duration::from_millis(100))
                    == Err(mpsc::RecvTimeoutError::Timeout)
            {}
        }
    }
}

/// Windows doesn't ask.
#[cfg(not(target_os = "macos"))]
mod system {
    pub fn status(_track: usize) -> &'static str {
        "granted"
    }

    pub fn ask(_track: usize) {}
}
