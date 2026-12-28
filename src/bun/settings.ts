import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { SETTINGS } from "./paths";

interface Settings {
	/** What to call you, instead of "Me". */
	name?: string;
	/** Whether the first run was completed. */
	welcomed?: boolean;
}

/** Names are one short line. */
export const cleanName = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 40);

export function readSettings(): Settings {
	try {
		return JSON.parse(readFileSync(SETTINGS, "utf8")) as Settings;
	} catch {
		return {};
	}
}

export function writeSettings(settings: Settings) {
	mkdirSync(dirname(SETTINGS), { recursive: true });
	writeFileSync(SETTINGS, `${JSON.stringify(settings, null, 2)}\n`);
}
