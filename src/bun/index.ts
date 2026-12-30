import { mkdirSync } from "node:fs";
import { join } from "node:path";
import Electrobun, { ApplicationMenu, BrowserView, BrowserWindow, GlobalShortcut, PATHS, Tray, Utils } from "electrobun/main";
import type { AppRPC, State } from "../shared/types";
import { capturePath, MEETINGS } from "./paths";
import { Onboarding } from "./onboarding";
import { SystemPermissions } from "./permissions";
import { Recorder } from "./recorder";
import { readSettings } from "./settings";

const bin = join(PATHS.RESOURCES_FOLDER, "app", "bin");
const permissions = new SystemPermissions(capturePath(bin));

const recorder = new Recorder(bin, permissions, {
	onState: (state) => {
		updateTray(state);
		rpc?.send.state(state);
	},
	onChunks: (track, chunks) => rpc?.send.chunks({ track, chunks }),
	onDraft: (track, chunks) => rpc?.send.draft({ track, chunks }),
	onTranscript: (transcript) => rpc?.send.transcript(transcript),
	onLevel: (level) => rpc?.send.level(level),
});

const onboarding = new Onboarding(permissions, (setup) => rpc?.send.setup(setup));

const defineRPC = () =>
	BrowserView.defineRPC<AppRPC>({
		handlers: {
			requests: {
				load: () => ({
					state: recorder.state,
					transcript: recorder.transcript,
					setup: onboarding.state,
					name: readSettings().name ?? "",
				}),
				copy: () => {
					if (recorder.meeting) Utils.clipboardWriteText(recorder.meeting.markdown());
					return recorder.meeting !== null;
				},
			},
			messages: {
				setUp: ({ name }) => void onboarding.finish(name),
				allow: (track) => void onboarding.allow(track),
				start: () => start(),
				stop: () => void recorder.stop(),
				rename: ({ speaker, name }) => recorder.rename(speaker, name),
				openFile: () => {
					if (recorder.meeting) Utils.openPath(recorder.meeting.transcriptPath);
				},
			},
		},
	});

let win: BrowserWindow | null = null;
let rpc: ReturnType<typeof defineRPC> | null = null;
/** The size is fixed: the screens are laid out for it. Only where the window was is remembered. */
let frame = { width: 380, height: 460 };

/** Closing the window only closes the view: it is rebuilt from the recorder. */
function showWindow() {
	if (win) {
		win.show();
		return;
	}
	const ownRpc = defineRPC();
	const own = new BrowserWindow({
		title: "Meetings",
		url: "views://mainview/index.html",
		frame,
		titleBarStyle: "hiddenInset",
		styleMask: { Resizable: false },
		// Centers the window's buttons in the page's header.
		trafficLightOffset: { x: 6, y: 6 },
		// Your name can be typed right away, but a recording never takes the focus.
		activate: onboarding.state !== null,
		rpc: ownRpc,
	});
	own.setAlwaysOnTop(true);
	own.on("move", () => {
		frame = own.getFrame();
	});
	own.on("close", () => {
		if (win !== own) return;
		win = null;
		rpc = null;
	});
	win = own;
	rpc = ownRpc;
}

function start() {
	if (onboarding.state) {
		showWindow();
		return;
	}
	try {
		recorder.start();
	} catch (error) {
		console.error(error);
		Utils.showNotification({ title: "Couldn't start recording", body: String(error) });
		return;
	}
	showWindow();
}

/** Starts and stops from any app. ⌃⌥R, which little else uses. */
const HOTKEY = "Control+Alt+R";
const HOTKEY_HINT = process.platform === "darwin" ? "⌃⌥R" : "Ctrl+Alt+R";

function toggle() {
	if (recorder.state.phase === "recording") void recorder.stop();
	else if (recorder.state.phase === "idle") start();
}

// However the app is quit, the transcript is finished first.
Electrobun.events.on("before-quit", (event: { response?: { allow: boolean } }) => {
	if (recorder.state.phase === "idle") return;
	event.response = { allow: false };
	void recorder.stop().then(() => Utils.quit());
});

const icon = (name: string) => `views://assets/${name}.png`;
const tray = new Tray({ image: icon("idle"), template: true, width: 18, height: 18 });

function updateTray({ phase }: State) {
	// On macOS an image that is set later ignores the size and the light or dark menu bar,
	// so there a dot next to it shows the recording.
	const recording = phase === "recording";
	if (process.platform === "darwin") tray.setTitle(recording ? "●" : "");
	else tray.setImage(icon(recording ? "recording" : "idle"));
	tray.setMenu([
		recording
			? { type: "normal", label: `Stop Recording  ${HOTKEY_HINT}`, action: "stop" }
			: {
					type: "normal",
					label: phase === "finishing" ? "Finishing…" : `Start Recording  ${HOTKEY_HINT}`,
					action: "start",
					enabled: phase === "idle",
				},
		{ type: "normal", label: "Show Transcript", action: "show" },
		{ type: "normal", label: "Open Recordings Folder", action: "folder" },
		{ type: "divider" },
		{ type: "normal", label: "Quit", action: "quit" },
	]);
}

tray.on("tray-clicked", (event) => {
	switch ((event as { data: { action: string } }).data.action) {
		case "start":
			return start();
		case "stop":
			return void recorder.stop();
		case "show":
			return showWindow();
		case "folder":
			mkdirSync(MEETINGS, { recursive: true });
			return void Utils.openPath(MEETINGS);
		case "quit":
			return void Utils.quit();
	}
});

Utils.setDockIconVisible(false);
// Never seen in a menu bar app, but macOS takes ⌘Q, ⌘W and ⌘V from it.
// ⌘Q only closes the window: the app is quit from the menu bar.
ApplicationMenu.setApplicationMenu([
	{ label: "Meetings", submenu: [{ label: "Close Window", action: "close-window", accelerator: "q" }] },
	{
		label: "Edit",
		submenu: [
			{ role: "undo" },
			{ role: "redo" },
			{ type: "separator" },
			{ role: "cut" },
			{ role: "copy" },
			{ role: "paste" },
			{ role: "selectAll" },
		],
	},
	{ label: "Window", submenu: [{ role: "close", accelerator: "w" }] },
]);
updateTray(recorder.state);
if (onboarding.state) showWindow();
ApplicationMenu.on("application-menu-clicked", (event) => {
	if ((event as { data: { action: string } }).data.action === "close-window") win?.close();
});
if (!GlobalShortcut.register(HOTKEY, toggle)) console.warn(`${HOTKEY} is taken by another app`);
// For trying the app from a terminal: starts recording right away.
if (process.env.MEETINGS_AUTOSTART) start();
