import type { Access, Permissions, Track } from "../shared/types";
import { TRACKS } from "./capture";

const SETTINGS: Record<Track, string> = {
	me: "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone",
	them: "x-apple.systempreferences:com.apple.preference.security?Privacy_AudioCapture",
};

function parse(output: string): Permissions {
	const [me, them] = output.trim().split("\t") as Access[];
	return { me: me || "unknown", them: them || "unknown" };
}

/** What macOS lets the app record. The native helper finds out: see permissions.rs. */
export class SystemPermissions {
	constructor(private readonly helper: string) {}

	/** Takes a few milliseconds. */
	readNow(): Permissions {
		return parse(Bun.spawnSync([this.helper, "permissions"]).stdout.toString());
	}

	read(): Promise<Permissions> {
		return this.run([]);
	}

	/** Shows the system's question, and resolves once it is answered. It is only ever shown once. */
	ask(track: Track): Promise<Permissions> {
		return this.run([String(TRACKS.indexOf(track))]);
	}

	/** After a no, only System Settings can change it. */
	openSettings(track: Track) {
		Bun.spawn(["open", SETTINGS[track]]);
	}

	private async run(args: string[]): Promise<Permissions> {
		// The helper stops when stdin closes, so it stays open until there is an answer.
		const helper = Bun.spawn([this.helper, "permissions", ...args], {
			stdin: "pipe",
			stdout: "pipe",
			stderr: "inherit",
			windowsHide: true,
		});
		return parse(await new Response(helper.stdout).text());
	}
}
