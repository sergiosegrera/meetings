import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { DIARIZER, MODEL, MODELS, PROJECTOR } from "./paths";

const HUGGING_FACE = "https://huggingface.co";
const COHERE = `${HUGGING_FACE}/ggml-org/cohere-transcribe-2.0-nano-GGUF/resolve/b136349f147af4160b079e667e00601eda37a4a8`;
const FILES = [
	{
		name: MODEL,
		url: `${COHERE}/${MODEL}`,
		bytes: 89_564_544,
		sha256: "f74c2d3aad7fd4d21a35d4f073c52f773174f23f08e45714310defbc5ca711b7",
	},
	{
		name: PROJECTOR,
		url: `${COHERE}/${PROJECTOR}`,
		bytes: 383_457_888,
		sha256: "8d63b09ac86cea21f190e35a3e7dabd0a1357499590fa9c7984c6e72c51ef90c",
	},
	{
		name: DIARIZER,
		url: `${HUGGING_FACE}/nvidia/Nemotron-3-Diarization/resolve/f667ed73aee57d40cc39428eb768b4fd87a0a29e/Nemotron-3-Diarization.q8_0.gguf`,
		bytes: 107_012_128,
		sha256: "08456d9e22cd9a323c0364d98375f3746d6e68507ebb705cd46438c534c7a3a1",
	},
];

const missing = () => FILES.filter(({ name }) => !existsSync(join(MODELS, name)));

/** Bytes still to download. */
export const missingBytes = () => missing().reduce((sum, { bytes }) => sum + bytes, 0);

/** Downloads the models that aren't there yet. Finished ones are kept if a later one fails. */
export async function downloadModels(onProgress: (bytes: number) => void) {
	mkdirSync(MODELS, { recursive: true });
	let done = 0;
	for (const { name, url, sha256 } of missing()) {
		const path = join(MODELS, name);
		const partial = `${path}.partial`;
		const response = await fetch(url);
		if (!response.ok || !response.body) throw new Error(`${name}: the server answered ${response.status}`);
		const hash = new Bun.CryptoHasher("sha256");
		const file = Bun.file(partial).writer();
		try {
			for await (const data of response.body) {
				hash.update(data);
				file.write(data);
				await file.flush();
				done += data.length;
				onProgress(done);
			}
		} finally {
			await file.end();
		}
		if (hash.digest("hex") !== sha256) {
			rmSync(partial);
			throw new Error(`${name} doesn't match its checksum`);
		}
		renameSync(partial, path);
	}
}
