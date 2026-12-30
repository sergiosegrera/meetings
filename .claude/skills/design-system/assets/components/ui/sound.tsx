"use client";

// Short interface sounds, synthesized with the Web Audio API so there are no audio files.
// Silent until a person turns them on with setSound(true).
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn, popupMotion } from "@/lib/cn";
import { buttonClass } from "./button";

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
  hover: [{ from: 3200, to: 2600, seconds: 0.012, volume: 0.015 }],
  press: [{ from: 240, to: 120, seconds: 0.05, volume: 0.12 }],
  tick: [{ from: 2200, to: 1500, seconds: 0.018, volume: 0.04, wave: "triangle" }],
  on: [{ from: 520, to: 820, seconds: 0.06, volume: 0.06 }],
  off: [{ from: 620, to: 390, seconds: 0.06, volume: 0.06 }],
  success: [
    { from: 660, seconds: 0.11, volume: 0.05 },
    { from: 988, at: 0.08, seconds: 0.16, volume: 0.05 },
  ],
  error: [
    { from: 311, seconds: 0.1, volume: 0.08, wave: "triangle" },
    { from: 233, at: 0.11, seconds: 0.16, volume: 0.08, wave: "triangle" },
  ],
  // A chime with a faint octave over each note, so it rings.
  message: [
    { from: 1047, seconds: 0.09, volume: 0.07 },
    { from: 2093, seconds: 0.05, volume: 0.012 },
    { from: 1568, at: 0.09, seconds: 0.22, volume: 0.06 },
    { from: 3136, at: 0.09, seconds: 0.1, volume: 0.01 },
  ],
  // One bell with two fainter overtones, ringing out.
  record: [
    { from: 880, seconds: 0.45, volume: 0.06 },
    { from: 1760, seconds: 0.22, volume: 0.015 },
    { from: 2637, seconds: 0.1, volume: 0.006 },
  ],
} satisfies Record<string, Note[]>;

export type SoundName = keyof typeof sounds;

const key = "sound";
const change = "soundchange";
const notice = "soundnotice";
let unsaved: boolean | undefined;

export function soundOn() {
  if (typeof window === "undefined") return false;
  if (unsaved !== undefined) return unsaved;
  try {
    return localStorage.getItem(key) === "on";
  } catch {
    return false;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(key, on ? "on" : "off");
    unsaved = undefined;
  } catch {
    // Storage is blocked, so the choice lasts as long as the page.
    unsaved = on;
  }
  window.dispatchEvent(new Event(change));
  if (on) askForNotice();
}

// iPadOS says it is a Mac, and is told apart by its touch screen.
const onIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/** iOS mutes these sounds in Silent Mode and a page can't tell, so say so the first time they are turned on. */
function askForNotice() {
  if (!onIOS()) return;
  try {
    if (localStorage.getItem(notice)) return;
    localStorage.setItem(notice, "seen");
  } catch {
    // Storage is blocked, so it shows each time.
  }
  window.dispatchEvent(new Event(notice));
}

function SilentModeNotice() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(notice, show);
    return () => window.removeEventListener(notice, show);
  }, []);
  return (
    <Dialog open={open} onOpenChange={(next: boolean) => setOpen(next)}>
      <DialogBackdrop />
      <DialogContent className={cn(popupMotion, "fixed inset-0 z-50 m-auto h-fit w-105 max-w-[calc(100vw-32px)] rounded-xl bg-popover p-4 text-foreground shadow-float")}>
        <DialogTitle className="font-medium">Turn off Silent Mode to hear sounds</DialogTitle>
        <DialogDescription className="mt-2 text-muted-foreground">
          Your device mutes these sounds while Silent Mode is on. You can turn it off with the button or switch on the side, or in Control Center.
        </DialogDescription>
        <div className="mt-4 flex justify-end">
          <DialogClose className={buttonClass()}>Got it</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function subscribe(notify: () => void) {
  window.addEventListener(change, notify);
  // Another tab or frame changed it.
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(change, notify);
    window.removeEventListener("storage", notify);
  };
}

/** Whether sounds are on, for a toggle. */
export const useSound = () => useSyncExternalStore(subscribe, soundOn, () => false);

/** A note on any audio context, which is also how a sound can be rendered offline. */
export function schedule(context: BaseAudioContext, name: SoundName, pitch = 1) {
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

/** Does nothing while sounds are off, unless `always` is set, for trying one out. */
export function play(name: SoundName, { always = false } = {}) {
  if (typeof window === "undefined" || (!always && !soundOn())) return;
  // A new message is the one thing worth hearing from a background tab.
  if (document.hidden && name !== "message") return;
  const asked = performance.now();
  // The same sound many times at once is one noise, and a burst of messages is one chime.
  if (asked - (last[name] ?? -Infinity) < (name === "message" ? 1000 : 40)) return;
  last[name] = asked;
  audio ??= new AudioContext({ latencyHint: "interactive" });
  const context = audio;
  // A little different each time, so repeats don't grate.
  const start = () => schedule(context, name, 1 + (Math.random() - 0.5) * 0.04);
  if (context.state === "running") return start();
  // Browsers hold audio until the person has touched the page. A sound that waited too long is dropped.
  void context.resume().then(() => performance.now() - asked < 200 && start());
}

// The first match wins. Anything not listed, links included, is silent.
function soundFor(target: Element): SoundName | undefined {
  const control = target.closest('[data-sound], button, summary, [role^="menuitem"], [role="option"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"]');
  if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
  const own = control.getAttribute("data-sound");
  if (own !== null) return own in sounds ? (own as SoundName) : undefined;
  // Read before the control changes, so this is the state it is leaving.
  if (control.matches('[role="switch"], [role="menuitemcheckbox"]')) return control.getAttribute("aria-checked") === "true" ? "off" : "on";
  return control.matches('[role^="menuitem"], [role="option"], [role="tab"], [role="radio"], [role="checkbox"], [aria-pressed]') ? "tick" : "press";
}

// Choices that sit side by side or in a list. Mark any other with `data-sound-hover`.
const choices = '[data-sound-hover], nav a, nav button, [role^="menuitem"], [role="option"], [role="tab"], [role="radio"], [role="treeitem"]';

/**
 * Mount once at the root of an app to give clicks and hovers their sounds. Set `data-sound` on a control to pick
 * another click sound, or `data-sound="none"` to silence
 * the control. Call play("success"), play("error") or play("message")
 * yourself.
 *
 * It also holds the dialog that tells people on iPhone and iPad about Silent Mode.
 */
export function Sounds() {
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const name = soundFor(event.target);
      if (name) play(name);
    };
    let over: Element | null = null;
    // Movement, not entering, so scrolling a list under a still pointer stays quiet.
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
      const choice = event.target.closest(choices);
      if (choice === over) return;
      over = choice;
      if (!choice || choice.matches(':disabled, [aria-disabled="true"], [data-sound="none"]')) return;
      // A hover can't start audio, so it is silent until the first click or key.
      if (navigator.userActivation?.hasBeenActive !== false) play("hover");
    };
    document.body.addEventListener("pointermove", move);
    // On the body, so a click the document swallows (a held tooltip) stays silent.
    document.body.addEventListener("click", click, true);
    return () => {
      document.body.removeEventListener("pointermove", move);
      document.body.removeEventListener("click", click, true);
    };
  }, []);
  return <SilentModeNotice />;
}
