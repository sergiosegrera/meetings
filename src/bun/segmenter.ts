import { SAMPLE_RATE } from "./audio";

export interface Segment {
	/** Seconds from the start of the track. */
	start: number;
	end: number;
	samples: Int16Array;
}

const FRAME = SAMPLE_RATE * 0.03;
const frames = (seconds: number) => Math.round((seconds * SAMPLE_RATE) / FRAME);

const PADDING = frames(0.24);
const MIN_SPEECH = frames(0.21);
/** The pause that ends a chunk, and a shorter one once it's long enough to be worth showing. */
const PAUSE = frames(0.6);
const LONG = frames(6);
const LONG_PAUSE = frames(0.2);
/** The model takes 35 s at most. */
const MAX = frames(28);
const CUT_WINDOW = frames(8);

const MIN_LEVEL = 0.002; // about -54 dBFS
const SPEECH_OVER_NOISE = 3; // about 10 dB
/** Always worth transcribing, however steady (about -34 dBFS): speech over music, say. */
const LOUD_LEVEL = 0.02;
const NOISE_WINDOW = frames(8);

/** Cuts a track into chunks of speech at its pauses, by loudness over the background noise. */
export class Segmenter {
	private rest = new Int16Array(0);
	private audio: Int16Array[] = [];
	private levels: number[] = [];
	/** Index of `audio[0]` in the track, in frames. */
	private offset = 0;
	private speech = 0;
	private silence = 0;
	private inSpeech = false;
	private recent: number[] = [];

	constructor(private readonly onSegment: (segment: Segment) => void) {}

	push(samples: Int16Array) {
		const all = new Int16Array(this.rest.length + samples.length);
		all.set(this.rest);
		all.set(samples, this.rest.length);
		let at = 0;
		for (; at + FRAME <= all.length; at += FRAME) this.frame(all.slice(at, at + FRAME));
		this.rest = all.slice(at);
	}

	flush() {
		if (this.inSpeech) this.emit(this.audio.length);
	}

	/** What is being said right now, before the pause that ends it. */
	current(): Segment | null {
		return this.inSpeech && this.speech >= MIN_SPEECH ? this.segment(this.audio.length) : null;
	}

	private frame(samples: Int16Array) {
		let sum = 0;
		for (const sample of samples) sum += sample * sample;
		const level = Math.sqrt(sum / samples.length) / 32768;

		this.recent.push(level);
		if (this.recent.length > NOISE_WINDOW) this.recent.shift();
		const noise = Math.min(...this.recent);
		const threshold = Math.min(Math.max(MIN_LEVEL, noise * SPEECH_OVER_NOISE), LOUD_LEVEL);
		const loud = level > threshold;

		this.audio.push(samples);
		this.levels.push(level);

		if (loud) {
			this.inSpeech = true;
			this.speech++;
			this.silence = 0;
		} else {
			this.silence++;
		}

		if (!this.inSpeech) {
			this.drop(this.audio.length - PADDING);
			return;
		}
		const pause = this.audio.length > LONG ? LONG_PAUSE : PAUSE;
		if (this.silence >= pause) {
			this.emit(this.audio.length - this.silence + Math.min(this.silence, PADDING));
		} else if (this.audio.length >= MAX) {
			this.emit(this.quietestCut(), true);
		}
	}

	/** Where to cut someone who doesn't pause: the quietest moment of the last seconds. */
	private quietestCut(): number {
		let best = this.levels.length;
		let lowest = Number.POSITIVE_INFINITY;
		for (let i = this.levels.length - CUT_WINDOW; i < this.levels.length - 3; i++) {
			const level = this.levels[i]! + this.levels[i + 1]! + this.levels[i + 2]!;
			if (level < lowest) {
				lowest = level;
				best = i + 2;
			}
		}
		return best;
	}

	private emit(end: number, stillSpeaking = false) {
		if (this.speech >= MIN_SPEECH) this.onSegment(this.segment(end));
		this.drop(end);
		this.inSpeech = stillSpeaking;
		this.speech = stillSpeaking ? this.audio.length : 0;
		this.silence = 0;
	}

	private segment(end: number): Segment {
		const samples = new Int16Array(end * FRAME);
		for (let i = 0; i < end; i++) samples.set(this.audio[i]!, i * FRAME);
		const seconds = (frame: number) => (frame * FRAME) / SAMPLE_RATE;
		return { start: seconds(this.offset), end: seconds(this.offset + end), samples };
	}

	private drop(count: number) {
		if (count <= 0) return;
		this.audio.splice(0, count);
		this.levels.splice(0, count);
		this.offset += count;
	}
}
