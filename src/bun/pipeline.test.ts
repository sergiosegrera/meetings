import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loudness, SAMPLE_RATE } from "./audio";
import { splitByTurns, toTurns, type Turn } from "./diarizer";
import { guessLanguage } from "./language";
import { clock } from "../shared/types";
import { Meeting } from "./meeting";
import { type Segment, Segmenter } from "./segmenter";

/** Speech stands in as a tone, over a little noise. */
function audio(...parts: [kind: "speech" | "quiet", seconds: number][]): Int16Array {
	const samples: number[] = [];
	for (const [kind, seconds] of parts) {
		for (let i = 0; i < seconds * SAMPLE_RATE; i++) {
			const tone = kind === "speech" ? Math.sin(i * 0.2) * 6000 : 0;
			samples.push(tone + Math.sin(i * 1.7) * 20);
		}
	}
	return Int16Array.from(samples);
}

function segment(samples: Int16Array, block = 800): Segment[] {
	const segments: Segment[] = [];
	const segmenter = new Segmenter((s) => segments.push(s));
	for (let at = 0; at < samples.length; at += block) segmenter.push(samples.slice(at, at + block));
	segmenter.flush();
	return segments;
}

test("cuts at pauses, with the right times", () => {
	const segments = segment(audio(["quiet", 2], ["speech", 3], ["quiet", 1], ["speech", 2]));
	expect(segments.length).toBe(2);
	expect(segments[0]!.start).toBeCloseTo(1.75, 0);
	expect(segments[0]!.end).toBeCloseTo(5.2, 0);
	expect(segments[1]!.start).toBeGreaterThan(5.5);
	for (const s of segments) expect(s.samples.length / SAMPLE_RATE).toBeCloseTo(s.end - s.start, 5);
});

test("ignores silence and clicks", () => {
	expect(segment(audio(["quiet", 20]))).toEqual([]);
	expect(segment(audio(["quiet", 1], ["speech", 0.06], ["quiet", 2]))).toEqual([]);
	expect(segment(new Int16Array(SAMPLE_RATE * 5))).toEqual([]);
});

test("never exceeds what the model takes, nor loses audio, without pauses", () => {
	const segments = segment(audio(["quiet", 1], ["speech", 90], ["quiet", 1]), 777);
	expect(segments.length).toBeGreaterThan(3);
	for (const s of segments) expect(s.end - s.start).toBeLessThan(30);
	for (let i = 1; i < segments.length; i++) {
		expect(segments[i]!.start).toBeCloseTo(segments[i - 1]!.end, 5);
	}
	expect(segments.at(-1)!.end).toBeGreaterThan(91);
});

test("saves both tracks in order, even when they finish out of order", async () => {
	const root = mkdtempSync(join(tmpdir(), "meetings-"));
	try {
		let calls = 0;
		const meeting = new Meeting(
			root,
			async () => {
				const n = ++calls;
				if (n === 1) await Bun.sleep(30);
				if (n === 3) throw new Error("no server");
				return `text ${n}`;
			},
			{ onChunks: () => {} },
		);
		meeting.write("them", audio(["quiet", 1], ["speech", 2], ["quiet", 1]));
		meeting.write("me", audio(["quiet", 5], ["speech", 2], ["quiet", 1], ["speech", 1]));
		await meeting.finish();

		const json = JSON.parse(readFileSync(join(meeting.path, "transcript.json"), "utf8"));
		expect(json.chunks.map((c: { text: string }) => c.text)).toEqual([
			"text 1",
			"text 2",
			"[not transcribed]",
		]);
		expect(json.endedAt).not.toBeNull();
		expect(readFileSync(meeting.transcriptPath, "utf8")).toContain("**Them** 00:00\n\ntext 1");
		const wav = readFileSync(join(meeting.path, "them.wav"));
		expect(wav.readUInt32LE(40)).toBe(4 * SAMPLE_RATE * 2);
		expect(wav.length).toBe(44 + 4 * SAMPLE_RATE * 2);
	} finally {
		rmSync(root, { recursive: true });
	}
});

test("formats times", () => {
	expect([clock(5.9), clock(65), clock(3661)]).toEqual(["00:05", "01:05", "1:01:01"]);
});

const turn = (start: number, end: number, speaker: string): Turn => ({ start, end, speaker });

test("makes overlapping speech into one speaker at a time", () => {
	expect(
		toTurns([turn(0, 10, "1"), turn(4, 5, "2"), turn(9, 15, "2"), turn(16, 18, "2")]),
	).toEqual([turn(0, 9.5, "1"), turn(9.5, 18, "2")]);
});

test("splits a chunk by its turns, covering all of it", () => {
	const turns = [turn(0, 5, "1"), turn(6, 9, "2"), turn(9.1, 20, "1")];
	expect(splitByTurns(1, 4, turns)).toEqual([turn(1, 4, "1")]);
	expect(splitByTurns(1, 12, turns)).toEqual([
		turn(1, 5.5, "1"),
		turn(5.5, 9.05, "2"),
		turn(9.05, 12, "1"),
	]);
	expect(splitByTurns(1, 6.2, turns)).toEqual([turn(1, 6.2, "1")]);
	expect(splitByTurns(30, 40, turns)).toEqual([]);
});

test("separates and names speakers", async () => {
	const root = mkdtempSync(join(tmpdir(), "meetings-"));
	try {
		const lengths: number[] = [];
		const asked: number[] = [];
		const meeting = new Meeting(
			root,
			async (samples) => {
				lengths.push(samples.length / SAMPLE_RATE);
				return "I think that is what they have to do.";
			},
			{ onChunks: () => {} },
			{
				current: () => [],
				write: () => {},
				finish: () => {},
				turns: async (until) => {
					asked.push(until);
					return [turn(1, 4, "1"), turn(4, 7, "2")];
				},
			},
		);
		meeting.write("them", audio(["quiet", 1], ["speech", 6], ["quiet", 1]));
		meeting.write("me", audio(["quiet", 9], ["speech", 2], ["quiet", 1]));
		await meeting.finish();
		expect(asked).toHaveLength(1);
		expect(meeting.chunks.map((c) => [c.track, c.speaker])).toEqual([
			["them", "1"],
			["them", "2"],
			["me", null],
		]);
		// The whole chunk first, for its language, then each part.
		const [whole, ...parts] = lengths.filter((_, i) => i < 4).sort((a, b) => b - a);
		expect(parts[0]! + parts[1]!).toBeCloseTo(whole!, 2);
		meeting.rename("2", "Alice");
		const saved = readFileSync(meeting.transcriptPath, "utf8");
		expect(saved).toContain("**Speaker 1**");
		expect(saved).toContain("**Alice** 00:04");
		meeting.rename("2", "");
		expect(meeting.markdown()).toContain("**Speaker 2**");
	} finally {
		rmSync(root, { recursive: true });
	}
});

test("drafts what is being said until its chunk is finished", async () => {
	const root = mkdtempSync(join(tmpdir(), "meetings-"));
	try {
		const seen: string[] = [];
		const show = (kind: string) => (_: unknown, chunks: { text: string }[]) =>
			void seen.push(`${kind} ${chunks.map((chunk) => chunk.text)}`);
		const meeting = new Meeting(
			root,
			async (samples) => `${(samples.length / SAMPLE_RATE).toFixed(0)} s`,
			{ onChunks: show("chunk"), onDraft: show("draft") },
		);
		meeting.write("me", audio(["quiet", 1]));
		await Bun.sleep(1);
		expect(seen).toEqual([]);
		meeting.write("me", audio(["speech", 2]));
		await Bun.sleep(1);
		expect(seen).toEqual(["draft 2 s"]);
		// With the padding around it. Its draft would come too late: the pause ends the chunk.
		await Bun.sleep(320);
		meeting.write("me", audio(["speech", 2]));
		meeting.write("me", audio(["quiet", 1]));
		await meeting.finish();
		expect(seen.at(-1)).toBe("chunk 5 s");
		expect(meeting.chunks.map((chunk) => chunk.text)).toEqual(["5 s"]);
	} finally {
		rmSync(root, { recursive: true });
	}
});

test("drafts both tracks when both talk", async () => {
	const root = mkdtempSync(join(tmpdir(), "meetings-"));
	try {
		const drafts = { me: 0, them: 0 };
		const meeting = new Meeting(root, async () => "text", {
			onChunks: () => {},
			onDraft: (track) => void drafts[track]++,
		});
		for (const track of ["me", "them"] as const) meeting.write(track, audio(["quiet", 1]));
		const second = audio(["speech", 1]);
		for (let i = 0; i < 24; i++) {
			meeting.write("me", second);
			meeting.write("them", second);
			await Bun.sleep(30);
		}
		await meeting.finish();
		expect(drafts.me).toBeGreaterThan(0);
		expect(drafts.them).toBeGreaterThan(0);
	} finally {
		rmSync(root, { recursive: true });
	}
});

test("measures loudness", () => {
	expect(loudness(new Int16Array(800))).toBe(0);
	expect(loudness(new Int16Array(800).fill(15_000))).toBe(1);
	const quiet = loudness(new Int16Array(800).fill(300));
	expect(quiet).toBeGreaterThan(0.2);
	expect(quiet).toBeLessThan(0.6);
});

test("guesses the language of a transcript", () => {
	expect(guessLanguage("I think that is what they have to do.")).toBe("en");
	expect(guessLanguage("La mente que divaga es la que va de un lado a otro, y los demás.")).toBe("es");
	expect(guessLanguage("C'est une question que je me pose pour vous.")).toBe("fr");
	expect(guessLanguage("今日はとても良い天気です")).toBe("ja");
	expect(guessLanguage("Okay.")).toBeNull();
});
