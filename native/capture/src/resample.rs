//! Streaming windowed-sinc resampler to 16 kHz mono.

use std::f64::consts::PI;

pub const RATE: u32 = 16_000;

pub struct Resampler {
    step: f64,
    cutoff: f64,
    half: usize,
    input: Vec<f32>,
    /// Position of the next output sample in `input`.
    pos: f64,
    kernel: Vec<f32>,
    kernel_frac: f64,
}

impl Resampler {
    pub fn new(from: u32) -> Self {
        let step = from as f64 / RATE as f64;
        // A little under Nyquist, to leave room for the filter's roll-off.
        let cutoff = 0.92 * (1.0 / step).min(1.0);
        let half = (16.0 / cutoff).ceil() as usize;
        Self {
            step,
            cutoff,
            half,
            input: vec![0.0; half],
            pos: half as f64,
            kernel: Vec::new(),
            kernel_frac: -1.0,
        }
    }

    pub fn process(&mut self, samples: &[f32], out: &mut Vec<f32>) {
        self.input.extend_from_slice(samples);
        while self.pos as usize + self.half + 1 < self.input.len() {
            let base = self.pos as usize;
            let frac = self.pos - base as f64;
            // At 48 kHz every output lands on an input sample, so this is computed once.
            if frac != self.kernel_frac {
                self.set_kernel(frac);
            }
            let first = base - self.half + 1;
            let window = &self.input[first..first + self.kernel.len()];
            out.push(window.iter().zip(&self.kernel).map(|(x, k)| x * k).sum());
            self.pos += self.step;
        }
        let used = (self.pos as usize).saturating_sub(self.half);
        self.input.drain(..used);
        self.pos -= used as f64;
    }

    fn set_kernel(&mut self, frac: f64) {
        let half = self.half as f64;
        self.kernel_frac = frac;
        self.kernel.clear();
        self.kernel.extend((0..self.half * 2).map(|i| {
            let x = i as f64 - half + 1.0 - frac;
            let window = 0.5 + 0.5 * (PI * x / half).cos();
            let t = PI * self.cutoff * x;
            let sinc = if t.abs() < 1e-9 { 1.0 } else { t.sin() / t };
            (self.cutoff * sinc * window) as f32
        }));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Amplitude of a sine after resampling, fed in uneven blocks.
    fn gain(from: u32, hz: f64) -> f32 {
        let input: Vec<f32> = (0..from)
            .map(|i| (2.0 * PI * hz * i as f64 / from as f64).sin() as f32)
            .collect();
        let mut resampler = Resampler::new(from);
        let mut out = Vec::new();
        for block in input.chunks(441) {
            resampler.process(block, &mut out);
        }
        assert!((out.len() as i64 - RATE as i64).abs() < 50, "{}", out.len());
        out[1000..15000].iter().fold(0.0, |a, x| a.max(x.abs()))
    }

    #[test]
    fn keeps_speech_and_removes_what_would_alias() {
        for from in [16_000, 24_000, 44_100, 48_000, 96_000] {
            assert!((gain(from, 1000.0) - 1.0).abs() < 0.02, "{from}");
        }
        for from in [44_100, 48_000, 96_000] {
            assert!(gain(from, 12_000.0) < 0.01, "{from}");
        }
    }
}
