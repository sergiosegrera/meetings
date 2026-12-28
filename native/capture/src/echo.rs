//! Takes the system audio back out of the microphone, which hears it from the speakers.

use sonora::{AudioProcessing, Config, StreamConfig, config::EchoCanceller};

use crate::resample::RATE;

/// The canceller works on 10 ms at a time.
const FRAME: usize = RATE as usize / 100;

pub struct EchoRemover {
    processing: AudioProcessing,
    system: Vec<f32>,
    microphone: Vec<f32>,
}

impl EchoRemover {
    pub fn new() -> Self {
        let stream = StreamConfig::new(RATE, 1);
        let config = Config {
            echo_canceller: Some(EchoCanceller::default()),
            ..Default::default()
        };
        Self {
            processing: AudioProcessing::builder()
                .config(config)
                .capture_config(stream)
                .render_config(stream)
                .build(),
            system: Vec::new(),
            microphone: Vec::new(),
        }
    }

    /// Both start at the same moment. What one is ahead of the other waits for the next call.
    pub fn process(&mut self, system: &[f32], microphone: &[f32]) -> Vec<f32> {
        self.system.extend_from_slice(system);
        self.microphone.extend_from_slice(microphone);
        let frames = self.system.len().min(self.microphone.len()) / FRAME;
        let mut out = vec![0.0; frames * FRAME];
        let mut unused = [0.0; FRAME];
        for (i, clean) in out.chunks_exact_mut(FRAME).enumerate() {
            let range = i * FRAME..(i + 1) * FRAME;
            let microphone = &self.microphone[range.clone()];
            let done = self
                .processing
                .process_render_f32(&[&self.system[range]], &mut [&mut unused])
                .and_then(|_| {
                    self.processing
                        .process_capture_f32(&[microphone], &mut [&mut *clean])
                });
            if done.is_err() {
                clean.copy_from_slice(microphone);
            }
        }
        self.system.drain(..frames * FRAME);
        self.microphone.drain(..frames * FRAME);
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn level(samples: &[f32]) -> f32 {
        (samples.iter().map(|s| s * s).sum::<f32>() / samples.len() as f32).sqrt()
    }

    #[test]
    fn removes_the_echo_and_keeps_the_rest() {
        let second = RATE as usize;
        let mut seed = 1u32;
        // Noise that comes and goes, like speech.
        let system: Vec<f32> = (0..second * 10)
            .map(|i| {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                let on = (i / (second / 5)) % 3 != 0;
                if on {
                    (seed >> 16) as f32 / 65536.0 * 0.4 - 0.2
                } else {
                    0.0
                }
            })
            .collect();
        let delay = second / 7;
        let echo: Vec<f32> = (0..system.len())
            .map(|i| {
                if i < delay {
                    0.0
                } else {
                    system[i - delay] * 0.3
                }
            })
            .collect();
        let mut remover = EchoRemover::new();
        let mut out = Vec::new();
        // Uneven pieces, as they come from two devices.
        let (mut s, mut m) = (0, 0);
        while s < system.len() || m < echo.len() {
            let (s2, m2) = ((s + 811).min(system.len()), (m + 797).min(echo.len()));
            out.extend(remover.process(&system[s..s2], &echo[m..m2]));
            (s, m) = (s2, m2);
        }
        assert_eq!(out.len(), system.len());
        assert!(level(&out[second * 5..]) < level(&echo[second * 5..]) * 0.1);

        // Without anything playing, the microphone stays as it is.
        let mut remover = EchoRemover::new();
        let out = remover.process(&vec![0.0; system.len()], &system);
        let ratio = level(&out[second * 5..]) / level(&system[second * 5..]);
        assert!((0.8..1.2).contains(&ratio), "{ratio}");
    }
}
