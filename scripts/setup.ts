/** Downloads llama.cpp and NeMo-Speech.cpp, and builds the native helper. Safe to run again. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { $ } from "bun";
import { capturePath, diarizerPaths, transcriberPaths } from "../src/bun/paths";

const LLAMA = "b13759";
type Builds = Record<string, { file: string; sha256: string }>;
const LLAMA_BUILDS: Builds = {
	"darwin-arm64": {
		file: `llama-${LLAMA}-bin-macos-arm64.tar.gz`,
		sha256: "9cb644957c6151059fa6879d76b39dc96ba8cb5695d1bf3eaa411ce5a2f95f30",
	},
	"win32-x64": {
		file: `llama-${LLAMA}-bin-win-vulkan-x64.zip`,
		sha256: "fd87831806e9cfb0287c46d0d923fd31fc040abbc57b0e3c72177a800963d8b8",
	},
};
const NEMO = "0.4.0";
const NEMO_BUILDS: Builds = {
	"darwin-arm64": {
		file: `nemo-speech-${NEMO}-macos-aarch64-metal.tar.gz`,
		sha256: "0062fde374788ef9dd723154d8f07c4e208520678e8273adaf562d4682887a09",
	},
	"win32-x64": {
		file: `nemo-speech-${NEMO}-windows-x86_64-vulkan.zip`,
		sha256: "b235e28dfb9b004e5211c7cdcc666497b7cdfe33f80d301e2a008917e0351ec0",
	},
};
const root = join(import.meta.dir, "..");
const vendor = join(root, "vendor");
const bin = join(vendor, "bin");

async function download(url: string, path: string, sha256: string) {
	if (existsSync(path)) return;
	console.log(`Downloading ${url.split("/").pop()}`);
	const partial = `${path}.partial`;
	await $`curl -fL --retry 3 --progress-bar -o ${partial} ${url}`;
	const hash = new Bun.CryptoHasher("sha256");
	for await (const data of Bun.file(partial).stream()) hash.update(data);
	if (hash.digest("hex") !== sha256) {
		rmSync(partial);
		throw new Error(`${url} doesn't match its checksum`);
	}
	renameSync(partial, path);
}

/**
 * Copies programs and libraries. Each Mac library has up to three names, of which only
 * libx.1.dylib is looked up: the app bundle would hold a full copy of each.
 */
function copyBinaries(from: string, to: string, wanted: RegExp) {
	const names = readdirSync(from, { withFileTypes: true })
		.filter((entry) => !entry.isDirectory())
		.map((entry) => entry.name);
	const library = (name: string) => name.match(/^(.+?)((?:\.\d+)*)\.dylib$/);
	const major = new Set(names.filter((name) => library(name)?.[2]?.match(/^\.\d+$/)));
	const hasMajor = (base: string) => [...major].some((name) => library(name)![1] === base);
	mkdirSync(to, { recursive: true });
	for (const name of names) {
		const isAlias = !major.has(name) && hasMajor(library(name)?.[1] ?? "");
		if (wanted.test(name) && !isAlias) copyFileSync(join(from, name), join(to, name));
	}
}

/** Downloads and unpacks a release, unless what it installs is already there. */
async function install(url: string, sha256: string, installed: string, copy: (from: string) => void) {
	const archive = join(vendor, url.split("/").pop()!);
	if (existsSync(archive) && existsSync(installed)) return;
	await download(url, archive, sha256);
	const unpacked = join(vendor, "unpacked");
	rmSync(unpacked, { recursive: true, force: true });
	mkdirSync(unpacked);
	// Windows' own tar reads zip files too.
	await $`tar -xf ${archive} -C ${unpacked}`;
	const program = basename(installed);
	const found = [...new Bun.Glob(`**/${program}`).scanSync({ cwd: unpacked, onlyFiles: false })][0];
	if (!found) throw new Error(`${program} is missing from ${url}`);
	copy(dirname(join(unpacked, found)));
	rmSync(unpacked, { recursive: true });
}

mkdirSync(bin, { recursive: true });
const platform = `${process.platform}-${process.arch}`;
const llama = LLAMA_BUILDS[platform];
const nemo = NEMO_BUILDS[platform];
if (!llama || !nemo) throw new Error(`Not supported yet: ${platform}`);

const { libraries } = transcriberPaths(bin);
const mtmd = join(libraries, process.platform === "win32" ? "mtmd.dll" : "libmtmd.1.dylib");
await install(
	`https://github.com/ggml-org/llama.cpp/releases/download/${LLAMA}/${llama.file}`,
	llama.sha256,
	mtmd,
	(from) => {
		rmSync(libraries, { recursive: true, force: true });
		// Not what only its command line tools use.
		copyBinaries(from, libraries, /^(lib)?(ggml.*|llama|mtmd)(\.\d+)*\.(dylib|dll)$|^LICENSE/);
	},
);
const { library } = diarizerPaths(bin);
await install(
	`https://github.com/NVIDIA/NeMo-Speech.cpp/releases/download/v${NEMO}/${nemo.file}`,
	nemo.sha256,
	library,
	(from) => {
		rmSync(dirname(library), { recursive: true, force: true });
		copyBinaries(from, dirname(library), /\.dylib$|\.dll$/);
		copyBinaries(join(from, "..", "share", "licenses", "nemo-speech"), dirname(library), /./);
	},
);
await $`cargo build --release --locked`.cwd(join(root, "native", "capture"));
const helper = capturePath("");
copyFileSync(join(root, "native", "capture", "target", "release", helper), join(bin, helper));
console.log("Ready: bun run dev");
