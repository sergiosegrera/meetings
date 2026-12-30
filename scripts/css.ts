/** Compiles the Tailwind stylesheet, and puts the fonts it names next to it. */
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { $ } from "bun";

const root = join(import.meta.dir, "..");
const out = join(root, "vendor", "css");

await $`bun x tailwindcss -i src/mainview/globals.css -o ${join(out, "globals.css")} --minify`.cwd(root);

// Tailwind inlines the font packages but leaves their `./files/…` paths as they are.
const css = readFileSync(join(out, "globals.css"), "utf8");
const packages = ["@fontsource-variable/inter", "@fontsource-variable/newsreader", "@fontsource/fragment-mono"];
const folders = packages.map((name) => dirname(Bun.resolveSync(`${name}/index.css`, root)));
mkdirSync(join(out, "files"), { recursive: true });
for (const [, file] of css.matchAll(/url\(["']?\.\/files\/([^)"']+)/g)) {
	const folder = folders.find((path) => Bun.file(join(path, "files", file!)).size > 0);
	if (!folder) throw new Error(`No font file ${file}`);
	copyFileSync(join(folder, "files", file!), join(out, "files", file!));
}
