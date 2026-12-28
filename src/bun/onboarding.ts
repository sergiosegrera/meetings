import type { Permissions, Setup, Track } from "../shared/types";
import { TRACKS } from "./capture";
import { downloadModels, missingBytes } from "./models";
import type { SystemPermissions } from "./permissions";
import { cleanName, readSettings, writeSettings } from "./settings";

/** The first run: your name, the permissions, and the models. */
export class Onboarding {
	/** Null once done. */
	state: Setup | null;
	private asking = false;
	private readonly settingsCheck: ReturnType<typeof setInterval> | undefined;

	constructor(
		private readonly system: SystemPermissions,
		private readonly onChange: (state: Setup | null) => void,
	) {
		const bytes = missingBytes();
		const permissions = system.readNow();
		// Permissions belong to the app's signature, so another build may have to ask again.
		const unasked = TRACKS.some((track) => permissions[track] === "ask");
		const needed = bytes > 0 || !readSettings().welcomed || unasked;
		this.state = needed ? { bytes, done: null, error: null, permissions } : null;
		// Notices what is changed in System Settings.
		if (needed) this.settingsCheck = setInterval(() => void this.checkSettings(), 2000);
	}

	async allow(track: Track) {
		if (!this.state || this.asking) return;
		if (this.state.permissions[track] === "denied") this.system.openSettings(track);
		else if (this.state.permissions[track] === "ask") await this.ask([track]);
	}

	async finish(name: string) {
		if (!this.state || this.state.done !== null || this.asking) return;
		writeSettings({ ...readSettings(), name: cleanName(name) || undefined });
		await this.ask(TRACKS);
		const bytes = missingBytes();
		this.change({ bytes, done: 0, error: null });
		let shown = 0;
		try {
			await downloadModels((done) => {
				if (performance.now() - shown < 100) return;
				shown = performance.now();
				this.change({ done });
			});
		} catch (error) {
			console.error("download failed:", error);
			const message = "The download failed. Check your connection and try again.";
			this.change({ bytes: missingBytes(), done: null, error: message });
			return;
		}
		writeSettings({ ...readSettings(), welcomed: true });
		clearInterval(this.settingsCheck);
		this.state = null;
		this.onChange(null);
	}

	/** One question at a time, for those that weren't answered yet. */
	private async ask(tracks: Track[]) {
		this.asking = true;
		try {
			for (const track of tracks) {
				if (this.state?.permissions[track] !== "ask") continue;
				this.change({ permissions: await this.system.ask(track) });
			}
		} catch (error) {
			console.error("asking for permission failed:", error);
		} finally {
			this.asking = false;
		}
	}

	private async checkSettings() {
		const before = this.state?.permissions;
		if (!before || this.asking || !TRACKS.some((track) => before[track] === "denied")) return;
		const permissions: Permissions = await this.system.read();
		if (TRACKS.some((track) => before[track] !== permissions[track])) this.change({ permissions });
	}

	private change(changes: Partial<Setup>) {
		if (!this.state) return;
		this.state = { ...this.state, ...changes };
		this.onChange(this.state);
	}
}
