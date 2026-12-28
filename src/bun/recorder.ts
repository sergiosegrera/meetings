import type { Chunk, State, Track, Transcript } from "../shared/types";
import { loudness, SAMPLE_RATE } from "./audio";
import { Capture, TRACKS } from "./capture";
import { Diarizer } from "./diarizer";
import { Meeting } from "./meeting";
import { capturePath, diarizerPaths, MEETINGS, transcriberPaths } from "./paths";
import type { SystemPermissions } from "./permissions";
import { cleanName, readSettings, writeSettings } from "./settings";
import { Transcriber } from "./transcriber";

const SOURCES: Record<Track, string> = { me: "microphone", them: "system audio" };
/** Without permission macOS sends pure zeros, which a working microphone never does. */
const SILENT_MIC = 5 * SAMPLE_RATE;

export interface RecorderEvents {
	onState: (state: State) => void;
	onChunks: (track: Track, chunks: Chunk[]) => void;
	onDraft: (track: Track, chunks: Chunk[]) => void;
	onTranscript: (transcript: Transcript) => void;
	/** How loud it is, from 0 to 1, ten times a second. */
	onLevel: (level: number) => void;
}

export class Recorder {
	meeting: Meeting | null = null;
	private phase: State["phase"] = "idle";
	private endedAt: number | null = null;
	private capture: Capture | null = null;
	private finished: Promise<void> = Promise.resolve();
	private problems: Partial<Record<Track, string>> = {};
	private zeros = 0;
	private peak = 0;
	private levelSent = 0;
	private speakersFailed = false;
	private readonly transcriber: Transcriber;

	constructor(
		private readonly bin: string,
		private readonly permissions: SystemPermissions,
		private readonly events: RecorderEvents,
	) {
		this.transcriber = new Transcriber(transcriberPaths(bin));
	}

	get state(): State {
		const [track, problem] = Object.entries(this.problems)[0] ?? [];
		let warning: string | null = null;
		if (track) warning = `Can't record the ${SOURCES[track as Track]}: ${problem}`;
		else if (this.speakersFailed) warning = "Couldn't tell the speakers apart.";
		else if (this.zeros >= SILENT_MIC) warning = "No sound from the microphone. Is it allowed?";
		return {
			phase: this.phase,
			startedAt: this.meeting?.startedAt.getTime() ?? null,
			endedAt: this.endedAt,
			warning,
		};
	}

	get transcript(): Transcript {
		return { chunks: this.meeting?.chunks ?? [], names: this.meeting?.names ?? {} };
	}

	/** Your own name is kept for the next meetings. */
	rename(speaker: string, name: string) {
		const clean = cleanName(name);
		if (speaker === "me") writeSettings({ ...readSettings(), name: clean || undefined });
		this.meeting?.rename(speaker, clean);
		this.events.onTranscript(this.transcript);
	}

	start() {
		if (this.phase !== "idle") return;
		this.problems = {};
		this.zeros = 0;
		this.speakersFailed = false;
		this.endedAt = null;
		this.meeting = new Meeting(
			MEETINGS,
			(samples, language) => this.transcriber.transcribe(samples, language),
			this.events,
			new Diarizer(diarizerPaths(this.bin), () => {
				this.speakersFailed = true;
				this.changed();
			}),
		);
		const { name } = readSettings();
		if (name) this.meeting.rename("me", name);
		this.transcriber.warmUp();
		this.capture = new Capture(capturePath(this.bin), {
			onAudio: (track, samples) => this.onAudio(track, samples),
			onProblem: (track, message) => {
				if (message) this.problems[track] = message;
				else delete this.problems[track];
				this.changed();
			},
		});
		this.phase = "recording";
		void this.checkPermissions(this.capture);
		// Also runs if the helper stops by itself, so what was recorded is kept.
		this.finished = this.capture.done
			.catch((error) => console.error("capture failed:", error))
			.then(() => this.finish());
		this.changed();
	}

	/** Resolves when the transcript is complete. */
	stop(): Promise<void> {
		this.capture?.stop();
		return this.finished;
	}

	/** Without permission there is only silence, which could also be a quiet call. */
	private async checkPermissions(capture: Capture) {
		const permissions = await this.permissions.read();
		if (this.capture !== capture) return;
		for (const track of TRACKS) {
			if (permissions[track] === "denied") this.problems[track] ??= "allow it in System Settings.";
		}
		this.changed();
	}

	private async finish() {
		this.capture = null;
		this.phase = "finishing";
		this.endedAt = Date.now();
		this.zeros = 0;
		this.changed();
		await this.meeting?.finish();
		// Frees the model's memory between meetings.
		this.transcriber.stop();
		this.phase = "idle";
		this.changed();
	}

	private onAudio(track: Track, samples: Int16Array) {
		this.meeting?.write(track, samples);
		this.peak = Math.max(this.peak, loudness(samples));
		if (performance.now() - this.levelSent >= 95) {
			this.events.onLevel(this.peak);
			this.levelSent = performance.now();
			this.peak = 0;
		}
		if (track !== "me") return;
		const wasSilent = this.zeros >= SILENT_MIC;
		this.zeros = samples.every((sample) => sample === 0) ? this.zeros + samples.length : 0;
		if (wasSilent !== this.zeros >= SILENT_MIC) this.changed();
	}

	private changed() {
		this.events.onState(this.state);
	}
}
