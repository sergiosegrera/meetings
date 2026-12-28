import type { ElectrobunConfig } from "electrobun";

/** Without a certificate the app is still built, but other Macs block it. See the README. */
const signed = Boolean(process.env.ELECTROBUN_DEVELOPER_ID);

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
			icons: "icon.iconset",
			// The other mode unpacks itself on first launch, from an app without the permission texts.
			bundleMode: "expanded",
			codesign: signed,
			notarize: signed,
			entitlements: { "com.apple.security.device.audio-input": true },
		},
		win: { bundleCEF: false },
	},
	scripts: { postBuild: "scripts/post-build.ts" },
} satisfies ElectrobunConfig;
