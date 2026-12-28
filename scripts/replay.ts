/**
 * Runs audio files through the pipeline as if they were being recorded, without the app:
 *   bun run replay them.wav [me.wav] [--out folder]
 * Any format ffmpeg reads works.
 */
import { join } from "node:path";
import { parseArgs } from "node:util";
import { $ } from "bun";
import { SAMPLE_RATE } from "../src/bun/audio";
import { Meeting } from "../src/bun/meeting";
import { Diarizer } from "../src/bun/diarizer";
import { downloadModels, missingBytes } from "../src/bun/models";
import { diarizerPaths, MEETINGS, transcriberPaths } from "../src/bun/paths";
import { Transcriber } from "../src/bun/transcriber";
import { clock, nameOf, speakerOf, type Track } from "../src/shared/types";

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: { out: { type: "string", default: MEETINGS } },
});
if (!positionals.length) throw new Error("Usage: bun run replay them.wav [me.wav] [--out folder]");

const read = async (path: string) =>
	new Int16Array(
		await $`ffmpeg -v error -i ${path} -f s16le -ar ${SAMPLE_RATE} -ac 1 -`.quiet().arrayBuffer(),
	);
const tracks: [Track, Int16Array][] = [["them", await read(positionals[0]!)]];
if (positionals[1]) tracks.push(["me", await read(positionals[1])]);

const bin = join(import.meta.dir, "..", "vendor", "bin");
if (missingBytes()) {
	console.log("Downloading the models");
	await downloadModels(() => {});
}
const transcriber = new Transcriber(transcriberPaths(bin));
const started = performance.now();
const meeting = new Meeting(
	values.out,
	(samples, language) => transcriber.transcribe(samples, language),
	{
		onChunks: (_, chunks) => {
			for (const chunk of chunks) {
				const name = nameOf(speakerOf(chunk), {});
				console.log(`${clock(chunk.start)}-${clock(chunk.end)} ${name.padEnd(9)} ${chunk.text}`);
			}
		},
	},
	new Diarizer(diarizerPaths(bin), () => {}),
);
const length = Math.max(...tracks.map(([, samples]) => samples.length));
const step = SAMPLE_RATE / 20;
for (let at = 0; at < length; at += step) {
	for (const [track, samples] of tracks) meeting.write(track, samples.slice(at, at + step));
}
await meeting.finish();
transcriber.stop();
const took = (performance.now() - started) / 1000;
console.log(`\n${clock(length / SAMPLE_RATE)} of audio in ${took.toFixed(1)} s: ${meeting.path}`);
