import type { ElectrobunConfig } from "electrobun";

export default {
	app: {
		name: "Meetings",
		identifier: "dev.meetings.recorder",
		version: "0.1.0",
	},
	runtime: { exitOnLastWindowClosed: false },
	build: {
		mainProcess: "bun",
		bun: { entrypoint: "src/bun/index.ts" },
		views: { mainview: { entrypoint: "src/mainview/index.ts" } },
		copy: {
			"src/mainview/index.html": "views/mainview/index.html",
			"src/mainview/index.css": "views/mainview/index.css",
			assets: "views/assets",
			"vendor/bin": "bin",
		},
		mac: {
			bundleCEF: false,
			entitlements: {
				"com.apple.security.device.audio-input": "Meetings transcribes what you say.",
			},
		},
		win: { bundleCEF: false },
	},
	scripts: { postBuild: "scripts/post-build.ts" },
} satisfies ElectrobunConfig;
