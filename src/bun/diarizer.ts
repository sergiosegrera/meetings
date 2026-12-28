export interface DiarizerPaths {
	runner: string;
	library: string;
	model: string;
}

/** A stretch of audio in which one person speaks, in seconds. */
export interface Turn {
	start: number;
	end: number;
	speaker: string;
}

/** Tells speakers apart as they talk: "1", "2"… in the order they first speak. */
export interface Speakers {
	write(samples: Int16Array): void;
	/** Who spoke, once it has heard that far. Empty if it doesn't work. */
	turns(until: number): Promise<Turn[]>;
	/** Who spoke, as far as it has heard. Null until it has heard anything. */
	current(): Turn[] | null;
	/** No more audio. */
	finish(): void;
}

/** Runs the model in the native helper. See native/capture/src/diarize.rs. */
export class Diarizer implements Speakers {
	private readonly helper;
	private segments: Turn[] = [];
	private heard = 0;
	private ended = false;
	private waiting: { until: number; resolve: () => void }[] = [];

	constructor(
		{ runner, library, model }: DiarizerPaths,
		private readonly onFailed: () => void,
	) {
		this.helper = Bun.spawn([runner, "diarize", library, model], {
			stdin: "pipe",
			stdout: "pipe",
			stderr: "pipe",
			windowsHide: true,
		});
		this.read().catch((error) => {
			console.error("diarization failed:", error);
			this.segments = [];
			this.end();
			this.onFailed();
		});
	}

	write(samples: Int16Array) {
		if (this.ended) return;
		this.helper.stdin.write(
			new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength).slice(),
		);
		this.helper.stdin.flush();
	}

	async turns(until: number): Promise<Turn[]> {
		if (!this.ended && this.heard < until) {
			await new Promise<void>((resolve) => this.waiting.push({ until, resolve }));
		}
		return toTurns(this.segments);
	}

	current(): Turn[] | null {
		return this.heard || this.ended ? toTurns(this.segments) : null;
	}

	finish() {
		this.helper.stdin.end();
	}

	private async read() {
		const errors = new Response(this.helper.stderr).text();
		const decoder = new TextDecoder();
		let pending = "";
		for await (const data of this.helper.stdout) {
			const lines = (pending + decoder.decode(data, { stream: true })).split("\n");
			pending = lines.pop()!;
			for (const line of lines) this.update(JSON.parse(line));
		}
		const code = await this.helper.exited;
		if (code !== 0) throw new Error(`it stopped with ${code}: ${(await errors).slice(-500)}`);
		this.end();
	}

	private update({ until, segments }: { until: number; segments: Turn[] }) {
		// Each line repeats the last minute, which may have changed.
		this.segments = [...this.segments.filter(({ end }) => end <= until - 60), ...segments];
		this.heard = until;
		this.wake((wait) => wait.until <= until);
	}

	private end() {
		this.ended = true;
		this.wake(() => true);
	}

	private wake(ready: (wait: { until: number }) => boolean) {
		const waiting = this.waiting;
		this.waiting = waiting.filter((wait) => !ready(wait));
		for (const wait of waiting) if (ready(wait)) wait.resolve();
	}
}

/** Makes overlapping speech into turns that follow each other, one speaker at a time. */
export function toTurns(segments: Turn[]): Turn[] {
	const turns: Turn[] = [];
	for (const next of segments.toSorted((a, b) => a.start - b.start || b.end - a.end)) {
		const last = turns.at(-1);
		if (last && next.speaker === last.speaker) {
			last.end = Math.max(last.end, next.end);
		} else if (!last || next.start >= last.end) {
			turns.push({ ...next });
		} else if (next.end > last.end) {
			// One takes over from the other: split what they share.
			const middle = (next.start + last.end) / 2;
			last.end = middle;
			turns.push({ ...next, start: middle });
		}
		// Else it's a word thrown in while someone else keeps talking.
	}
	return turns;
}

/** The turns within a chunk, which together cover all of it. Empty if nobody was heard. */
export function splitByTurns(start: number, end: number, turns: Turn[]): Turn[] {
	const inside = turns
		.map((turn) => ({
			...turn,
			start: Math.max(turn.start, start),
			end: Math.min(turn.end, end),
		}))
		.filter((turn) => turn.end > turn.start);
	// A sliver is a turn that belongs to the next chunk, or a boundary that's slightly off.
	const long = inside.filter((turn) => turn.end - turn.start >= 0.4);
	const parts: Turn[] = [];
	for (const turn of long.length ? long : inside.slice(0, 1)) {
		const last = parts.at(-1);
		if (last?.speaker === turn.speaker) last.end = turn.end;
		else parts.push({ ...turn });
	}
	parts.forEach((part, i) => {
		const next = parts[i + 1];
		if (i === 0) part.start = start;
		if (next) part.end = next.start = (part.end + next.start) / 2;
		else part.end = end;
	});
	return parts;
}
