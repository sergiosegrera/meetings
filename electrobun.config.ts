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
		views: {
			mainview: {
				entrypoint: "src/mainview/index.tsx",
				minify: true,
				// React's development build is several times the size.
				define: { "process.env.NODE_ENV": '"production"' },
			},
		},
		copy: {
			"src/mainview/index.html": "views/mainview/index.html",
			// Next to the page, so that url() means the same from the stylesheet and from a style.
			"vendor/css/globals.css": "views/mainview/globals.css",
			"vendor/css/files": "views/mainview/files",
			"src/mainview/illustrations": "views/mainview/illustrations",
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
	scripts: { preBuild: "scripts/css.ts", postBuild: "scripts/post-build.ts" },
} satisfies ElectrobunConfig;
