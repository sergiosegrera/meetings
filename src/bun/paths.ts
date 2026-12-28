import { homedir } from "node:os";
import { join } from "node:path";
import type { DiarizerPaths } from "./diarizer";
import type { TranscriberPaths } from "./transcriber";

const exe = process.platform === "win32" ? ".exe" : "";

export const MEETINGS = process.env.MEETINGS_DIR || join(homedir(), "Meetings");

/** Settings and models. */
const DATA =
	process.env.MEETINGS_DATA ||
	(process.platform === "win32"
		? join(process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "Meetings")
		: join(homedir(), "Library", "Application Support", "Meetings"));

/** The models live outside the app, so a rebuild doesn't copy half a gigabyte. */
export const MODELS = join(DATA, "models");
export const SETTINGS = join(DATA, "settings.json");

export const MODEL = "cohere-transcribe-2.0-nano-Q8_0.gguf";
export const PROJECTOR = "mmproj-cohere-transcribe-2.0-nano-Q8_0.gguf";

export const DIARIZER = "nemotron-3-diarization-Q8_0.gguf";

export const capturePath = (bin: string) => join(bin, `capture${exe}`);

export const transcriberPaths = (bin: string): TranscriberPaths => ({
	runner: capturePath(bin),
	libraries: join(bin, "llama"),
	model: join(MODELS, MODEL),
	projector: join(MODELS, PROJECTOR),
});

export const diarizerPaths = (bin: string): DiarizerPaths => ({
	runner: capturePath(bin),
	library: join(
		bin,
		"nemo",
		process.platform === "win32" ? "nemo_speech_asr_c-3.dll" : "libnemo_speech_asr_c.3.dylib",
	),
	model: join(MODELS, DIARIZER),
});
