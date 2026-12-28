import type { Track } from "../shared/types";

/** In the order the helper numbers them. */
export const TRACKS: Track[] = ["me", "them"];
const HEADER = 5;

export interface CaptureHandlers {
	onAudio: (track: Track, samples: Int16Array) => void;
	/** `message` is empty when the track works again. */
	onProblem: (track: Track, message: string) => void;
}

/** The native helper that records both tracks. See native/capture. */
export class Capture {
	private readonly helper;
	/** Settles when the helper has stopped and all its audio was handled. */
	readonly done: Promise<void>;

	constructor(path: string, handlers: CaptureHandlers) {
		this.helper = Bun.spawn([path], {
			stdin: "pipe",
			stdout: "pipe",
			stderr: "pipe",
			windowsHide: true,
		});
		this.done = Promise.all([this.readAudio(handlers), this.readProblems(handlers)]).then(
			() => {},
		);
	}

	stop() {
		this.helper.stdin.end();
	}

	private async readAudio({ onAudio }: CaptureHandlers) {
		let pending = Buffer.alloc(0);
		for await (const data of this.helper.stdout) {
			pending = pending.length ? Buffer.concat([pending, data]) : Buffer.from(data);
			while (pending.length >= HEADER) {
				const end = HEADER + pending.readUInt32LE(1);
				if (pending.length < end) break;
				// Copied out: samples have to start at an even address.
				const samples = new Int16Array(new Uint8Array(pending.subarray(HEADER, end)).buffer);
				onAudio(TRACKS[pending[0]!]!, samples);
				pending = pending.subarray(end);
			}
		}
	}

	private async readProblems({ onProblem }: CaptureHandlers) {
		const decoder = new TextDecoder();
		let pending = "";
		for await (const data of this.helper.stderr) {
			const lines = (pending + decoder.decode(data, { stream: true })).split("\n");
			pending = lines.pop()!;
			for (const line of lines) {
				const [track, message] = line.split("\t");
				const name = TRACKS[Number(track)];
				if (name && message !== undefined) onProblem(name, message);
				else console.error("capture:", line);
			}
		}
	}
}
