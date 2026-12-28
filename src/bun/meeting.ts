import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Chunk, clock, nameOf, type Names, speakerOf, type Track } from "../shared/types";
import { SAMPLE_RATE, WavFile } from "./audio";
import { type Speakers, splitByTurns, type Turn } from "./diarizer";
import { guessLanguage } from "./language";
import { type Segment, Segmenter } from "./segmenter";

/** Below this many seconds, the model often gets the language wrong. */
const SHORT = 4;
/** Seconds of speech before its first draft, and milliseconds between drafts. */
const DRAFT_MIN = 0.9;
const DRAFT_PAUSE = 300;
const two = (n: number) => String(n).padStart(2, "0");

function createFolder(root: string, at: Date): { name: string; path: string } {
	const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
	const base = `${day} ${two(at.getHours())}.${two(at.getMinutes())}`;
	let name = base;
	for (let n = 2; existsSync(join(root, name)); n++) name = `${base} (${n})`;
	const path = join(root, name);
	mkdirSync(path, { recursive: true });
	return { name, path };
}

/** The parts of a segment in which one person speaks, or all of it if nobody was told apart. */
function splitSegment({ start, end, samples }: Segment, turns: Turn[]) {
	const parts = splitByTurns(start, end, turns);
	const at = (seconds: number) => Math.round((seconds - start) * SAMPLE_RATE);
	return (parts.length ? parts : [{ start, end, speaker: null }]).map((part) => ({
		...part,
		samples: samples.subarray(at(part.start), at(part.end)),
	}));
}

export interface MeetingEvents {
	/** Finished chunks, which replace the track's draft. */
	onChunks: (track: Track, chunks: Chunk[]) => void;
	/** What is being said, which may still change. */
	onDraft?: (track: Track, chunks: Chunk[]) => void;
}

type Transcribe = (samples: Int16Array, language: string | null) => Promise<string>;

/** One recording: its folder, both audio files and the transcript, saved as it goes. */
export class Meeting {
	readonly startedAt = new Date();
	chunks: Chunk[] = [];
	names: Names = {};
	private readonly folder: { name: string; path: string };
	private readonly tracks: Record<Track, { wav: WavFile; segmenter: Segmenter }>;
	/** Each track in order: a short chunk needs the language of those before it. */
	private readonly pending: Record<Track, Promise<void>> = { me: Promise.resolve(), them: Promise.resolve() };
	private unfinished = 0;
	private readonly finished: Record<Track, number> = { me: 0, them: 0 };
	private drafting = false;
	/** By track, so that they take turns when both talk. */
	private readonly nextDraft: Record<Track, number> = { me: 0, them: 0 };
	private endedAt: Date | null = null;
	private nextId = 1;
	private readonly languages: Partial<Record<Track, string>> = {};

	constructor(
		root: string,
		private readonly transcribe: Transcribe,
		private readonly events: MeetingEvents,
		/** Tells the people on the other side apart. */
		private readonly speakers: Speakers | null = null,
	) {
		this.folder = createFolder(root, this.startedAt);
		const open = (track: Track) => ({
			wav: new WavFile(join(this.folder.path, `${track}.wav`)),
			segmenter: new Segmenter((segment) => this.add(track, segment)),
		});
		this.tracks = { me: open("me"), them: open("them") };
		this.save();
	}

	get path() {
		return this.folder.path;
	}

	get transcriptPath() {
		return join(this.folder.path, "transcript.md");
	}

	write(track: Track, samples: Int16Array) {
		this.tracks[track].wav.write(samples);
		if (track === "them") this.speakers?.write(samples);
		this.tracks[track].segmenter.push(samples);
		void this.draft(track);
	}

	/** Closes the audio, then waits for the last chunks. */
	async finish() {
		this.endedAt = new Date();
		for (const { wav, segmenter } of Object.values(this.tracks)) {
			segmenter.flush();
			wav.close();
		}
		this.speakers?.finish();
		await Promise.all(Object.values(this.pending));
		this.save();
	}

	rename(speaker: string, name: string) {
		if (name) this.names[speaker] = name;
		else delete this.names[speaker];
		this.save();
	}

	markdown(): string {
		const lines = this.chunks.map(
			(chunk) =>
				`**${nameOf(speakerOf(chunk), this.names)}** ${clock(chunk.start)}\n\n${chunk.text}\n`,
		);
		return [`# ${this.folder.name}\n`, ...lines].join("\n");
	}

	private add(track: Track, segment: Segment) {
		this.unfinished++;
		this.pending[track] = this.pending[track]
			.then(() => this.transcribeSegment(track, segment))
			.catch((error) => console.error("chunk failed:", error))
			.finally(() => this.unfinished--);
	}

	/** Makes a chunk of it, or several if more than one person speaks. */
	private async transcribeSegment(track: Track, segment: Segment) {
		const them = track === "them" && this.speakers;
		const parts = splitSegment(segment, them ? await them.turns(segment.end) : []);
		if (parts.length > 1 && !this.languages[track]) {
			const text = await this.tryTranscribe(segment.samples, null);
			this.languages[track] = guessLanguage(text) ?? undefined;
		}
		const chunks: Chunk[] = [];
		for (const { samples, ...part } of parts) {
			const short = part.end - part.start < SHORT;
			const text = await this.tryTranscribe(samples, short ? (this.languages[track] ?? null) : null);
			if (!text) continue;
			if (!short) this.languages[track] = guessLanguage(text) ?? this.languages[track];
			chunks.push({ id: this.nextId++, ...part, track, text });
		}
		for (const chunk of chunks) {
			// The two tracks finish out of order.
			const after = this.chunks.findLastIndex((other) => other.start <= chunk.start);
			this.chunks.splice(after + 1, 0, chunk);
		}
		this.save();
		this.finished[track]++;
		this.events.onChunks(track, chunks);
	}

	/** Transcribes what is being said so far, over and over, as often as the computer manages. */
	private async draft(track: Track) {
		const { onDraft } = this.events;
		// Finished chunks go first.
		if (!onDraft || this.unfinished || this.drafting) return;
		if (performance.now() < this.nextDraft[track]) return;
		const turns = track === "them" && this.speakers ? this.speakers.current() : [];
		const segment = turns && this.tracks[track].segmenter.current();
		if (!segment || segment.end - segment.start < DRAFT_MIN) return;
		this.drafting = true;
		const started = performance.now();
		const finished = this.finished[track];
		try {
			const chunks: Chunk[] = [];
			for (const { samples, ...part } of splitSegment(segment, turns)) {
				const short = part.end - part.start < SHORT;
				const text = await this.transcribe(samples, short ? (this.languages[track] ?? null) : null);
				if (text) chunks.push({ id: 0, ...part, track, text });
			}
			// The model ends every sentence, but this one still goes on.
			const last = chunks.at(-1);
			if (last) last.text = last.text.replace(/[.。]$/, "");
			// Unless the finished chunk was faster.
			if (finished === this.finished[track]) onDraft(track, chunks);
		} catch {
			// The finished chunk tries again.
		}
		const now = performance.now();
		this.drafting = false;
		this.nextDraft[track] = now + Math.max(DRAFT_PAUSE, 2 * (now - started));
	}

	private async tryTranscribe(samples: Int16Array, language: string | null): Promise<string> {
		try {
			return await this.transcribe(samples, language);
		} catch (error) {
			console.error("transcription failed:", error);
			return "[not transcribed]";
		}
	}

	private save() {
		const json = {
			startedAt: this.startedAt.toISOString(),
			endedAt: this.endedAt?.toISOString() ?? null,
			names: this.names,
			chunks: this.chunks,
		};
		this.replace("transcript.json", `${JSON.stringify(json, null, 2)}\n`);
		this.replace("transcript.md", this.markdown());
	}

	/** Never leaves a half-written file behind. */
	private replace(name: string, content: string) {
		const path = join(this.folder.path, name);
		writeFileSync(`${path}.tmp`, content);
		renameSync(`${path}.tmp`, path);
	}
}
