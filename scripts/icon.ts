/** Draws icon.svg in the sizes macOS wants, into icon.iconset. Runs on a Mac. */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { $ } from "bun";

const root = join(import.meta.dir, "..");
const folder = join(root, "icon.iconset");
mkdirSync(folder, { recursive: true });
for (const size of [16, 32, 128, 256, 512]) {
	for (const scale of [1, 2]) {
		const path = join(folder, `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`);
		const pixels = size * scale;
		await $`sips -s format png -z ${pixels} ${pixels} ${join(root, "icon.svg")} --out ${path}`.quiet();
	}
}
