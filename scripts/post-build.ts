/** Adds the texts of the permission questions, which Electrobun's config has no field for. */
import { readdirSync } from "node:fs";
import { join } from "node:path";

if (process.env.ELECTROBUN_OS === "macos") {
	const folder = process.env.ELECTROBUN_BUILD_DIR!;
	const app = readdirSync(folder).find((name) => name.endsWith(".app"));
	if (!app) throw new Error(`No app in ${folder}`);
	const plist = join(folder, app, "Contents", "Info.plist");
	const texts = {
		NSMicrophoneUsageDescription: "Meetings records and transcribes what you say.",
		NSAudioCaptureUsageDescription: "Meetings records and transcribes what others say.",
	};
	for (const [key, text] of Object.entries(texts)) {
		const { exitCode, stderr } = Bun.spawnSync([
			"plutil",
			"-replace",
			key,
			"-string",
			text,
			plist,
		]);
		if (exitCode !== 0) throw new Error(stderr.toString());
	}
}
