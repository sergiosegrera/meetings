// Short interface sounds, synthesized with the Web Audio API so there are no audio files.
import { useEffect } from "react";

type Note = {
  /** Pitch in Hz at the start, and where it slides to. */
  from: number;
  to?: number;
  /** Seconds after the sound starts. */
  at?: number;
  seconds: number;
  /** Peak volume, from 0 to 1. */
  volume: number;
  wave?: OscillatorType;
};

/** Every sound, as the notes that make it. Tune them here. */
export const sounds = {
  press: [{ from: 240, to: 120, seconds: 0.05, volume: 0.12 }],
  // One bell with two fainter overtones, ringing out.
  record: [
    { from: 880, seconds: 0.45, volume: 0.06 },
    { from: 1760, seconds: 0.22, volume: 0.015 },
    { from: 2637, seconds: 0.1, volume: 0.006 },
  ],
} satisfies Record<string, Note[]>;

export type SoundName = keyof typeof sounds;

function schedule(context: BaseAudioContext, name: SoundName, pitch = 1) {
  for (const { from, to = from, at = 0, seconds, volume, wave = "sine" } of sounds[name] as Note[]) {
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from * pitch, start);
    oscillator.frequency.exponentialRampToValueAtTime(to * pitch, start + seconds);
    const gain = context.createGain();
    // A short rise and a fade to nothing, so neither end clicks.
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(context.destination);
    oscillator.onended = () => gain.disconnect();
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }
}

let audio: AudioContext | undefined;
const last: Partial<Record<SoundName, number>> = {};

export function play(name: SoundName) {
  if (document.hidden) return;
  const asked = performance.now();
  // The same sound many times at once is one noise.
  if (asked - (last[name] ?? -Infinity) < 40) return;
  last[name] = asked;
  audio ??= new AudioContext({ latencyHint: "interactive" });
  const context = audio;
  // A little different each time, so repeats don't grate.
  const start = () => schedule(context, name, 1 + (Math.random() - 0.5) * 0.04);
  if (context.state === "running") return start();
  // Browsers hold audio until the person has touched the page. A sound that waited too long is dropped.
  void context.resume().then(() => performance.now() - asked < 200 && start());
}

/** Mount once: every button clicks. Set `data-sound` on one to pick another sound. */
export function Sounds() {
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest("button");
      if (!button || button.disabled) return;
      const own = button.getAttribute("data-sound");
      play(own && own in sounds ? (own as SoundName) : "press");
    };
    // Read on the way down, before the click changes what the button does.
    document.body.addEventListener("click", click, true);
    return () => document.body.removeEventListener("click", click, true);
  }, []);
  return null;
}
