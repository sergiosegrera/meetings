export interface TranscriberPaths {
	runner: string;
	/** Where llama.cpp's libraries are. */
	libraries: string;
	model: string;
	projector: string;
}

/** "clean" leaves out fillers and repeated words, "verbatim" keeps them. */
const MODE = "clean";
/** One of the model's codes, such as "en", to not have it detect the language. */
const LANGUAGE = process.env.MEETINGS_LANGUAGE || null;
/** Loading takes longer the first time, when the GPU's code is compiled. */
const TIMEOUT = 60_000;

/** The model, loaded in the native helper. See native/capture/src/transcribe.rs. */
class Model {
	private readonly helper;
	private readonly answers;
	private received = Buffer.alloc(0);

	constructor({ runner, libraries, model, projector }: TranscriberPaths) {
		this.helper = Bun.spawn([runner, "transcribe", libraries, model, projector], {
			stdin: "pipe",
			stdout: "pipe",
			stderr: "inherit",
			windowsHide: true,
		});
		this.answers = this.helper.stdout.getReader();
	}

	async transcribe(prompt: string, samples: Int16Array): Promise<string> {
		const text = Buffer.from(prompt);
		const header = Buffer.alloc(8);
		header.writeUInt32LE(text.length, 0);
		header.writeUInt32LE(samples.byteLength, 4);
		const audio = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
		this.helper.stdin.write(Buffer.concat([header, text, audio]));
		this.helper.stdin.flush();

		const timeout = setTimeout(() => this.helper.kill(), TIMEOUT);
		try {
			const answer = await this.read(5);
			const failed = answer[0] !== 0;
			const result = (await this.read(answer.readUInt32LE(1))).toString();
			if (failed) throw new Error(result);
			return result;
		} finally {
			clearTimeout(timeout);
		}
	}

	stop() {
		this.helper.stdin.end();
	}

	private async read(length: number): Promise<Buffer> {
		while (this.received.length < length) {
			const { done, value } = await this.answers.read();
			if (done) throw new Error("the transcriber stopped");
			this.received = Buffer.concat([this.received, value]);
		}
		const data = this.received.subarray(0, length);
		this.received = this.received.subarray(length);
		return data;
	}
}

/** Keeps the model loaded for the length of a recording, and transcribes one chunk at a time. */
export class Transcriber {
	private model: Model | null = null;
	private queue: Promise<unknown> = Promise.resolve();

	constructor(private readonly paths: TranscriberPaths) {}

	/** Loads the model ahead of the first chunk. */
	warmUp() {
		this.model ??= new Model(this.paths);
	}

	/** Detects the language unless it's given. */
	transcribe(samples: Int16Array, language: string | null = null): Promise<string> {
		const task = `<|${MODE}|><|${LANGUAGE ?? language ?? "unklang"}|>`;
		const prompt = `<|startofcontext|><|startoftranscript|><|pnc|>${task}`;
		const request = () => {
			this.model ??= new Model(this.paths);
			return this.model.transcribe(prompt, samples);
		};
		const result = this.queue.then(async () => {
			try {
				return await request();
			} catch (error) {
				// It may have crashed: one more try on a fresh one.
				console.error("transcriber restarted:", error);
				this.stop();
				return await request();
			}
		});
		this.queue = result.catch(() => {});
		return result;
	}

	/** Frees the model's memory. */
	stop() {
		this.model?.stop();
		this.model = null;
	}
}
