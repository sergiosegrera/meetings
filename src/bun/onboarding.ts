import type { Setup } from "../shared/types";
import { downloadModels, missingBytes } from "./models";
import { cleanName, readSettings, writeSettings } from "./settings";

/** The first run: your name, and the models. */
export class Onboarding {
	/** Null once done. */
	state: Setup | null;

	constructor(private readonly onChange: (state: Setup | null) => void) {
		const bytes = missingBytes();
		this.state = bytes || !readSettings().welcomed ? { bytes, done: null, error: null } : null;
	}

	async finish(name: string) {
		if (!this.state || this.state.done !== null) return;
		writeSettings({ ...readSettings(), name: cleanName(name) || undefined });
		const bytes = missingBytes();
		this.change({ bytes, done: 0, error: null });
		let shown = 0;
		try {
			await downloadModels((done) => {
				if (performance.now() - shown < 100) return;
				shown = performance.now();
				this.change({ bytes, done, error: null });
			});
		} catch (error) {
			console.error("download failed:", error);
			const message = "The download failed. Check your connection and try again.";
			this.change({ bytes: missingBytes(), done: null, error: message });
			return;
		}
		writeSettings({ ...readSettings(), welcomed: true });
		this.change(null);
	}

	private change(state: Setup | null) {
		this.state = state;
		this.onChange(state);
	}
}
