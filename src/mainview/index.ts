import { Electroview } from "electrobun/view";
import { type Access, type AppRPC, type Chunk, clock, nameOf, type Names, type Setup, speakerOf, type State, type Track, type Transcript } from "../shared/types";

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const transcript = get("transcript");
const empty = get("empty");
const record = get<HTMLButtonElement>("record");
const copy = get<HTMLButtonElement>("copy");
/** The last few seconds of sound, newest on the right. */
const levels: number[] = Array(24).fill(0);
const bars = levels.map(() => document.createElement("span"));
get("levels").append(...bars);

const SOURCES: Record<Track, string> = { me: "microphone", them: "system audio" };
let state: State = { phase: "idle", startedAt: null, endedAt: null, warning: null };
let startedAt: number | null = null;
let names: Names = {};
/** What is being said, by track. */
const drafts: Record<Track, Chunk[]> = { me: [], them: [] };
/** Follows new lines, unless you scrolled up to reread something. */
let following = true;

const rpc = Electroview.defineRPC<AppRPC>({
	handlers: { requests: {}, messages: { state: showState, setup: showSetup, chunks: showChunks, draft: showDraft, transcript: showTranscript, level: showLevel } },
});
new Electroview({ rpc });

function showSetup(setup: Setup | null) {
	const welcome = get("setup");
	welcome.hidden = !setup;
	record.hidden = setup !== null;
	showEmpty();
	if (!setup) return;
	for (const track of ["me", "them"] as const) showPermission(track, setup.permissions[track]);
	const megabytes = (bytes: number) => Math.round(bytes / 1e6);
	const downloading = setup.done !== null;
	get("continue").hidden = downloading;
	get<HTMLInputElement>("name").disabled = downloading;
	const progress = get<HTMLProgressElement>("progress");
	progress.hidden = !downloading;
	progress.value = setup.bytes ? (setup.done ?? 0) / setup.bytes : 1;
	get("note").textContent = downloading
		? `Downloading the speech models: ${megabytes(setup.done!)} of ${megabytes(setup.bytes)} MB`
		: (setup.error ??
			(setup.bytes ? `This downloads the speech models once, ${megabytes(setup.bytes)} MB.` : ""));
}

function showPermission(track: Track, access: Access) {
	const row = get(`allow-${track}`);
	row.hidden = access === "unknown";
	row.querySelector("span")!.hidden = access !== "granted";
	const button = row.querySelector("button")!;
	button.hidden = access === "granted";
	button.textContent = access === "denied" ? "Open Settings" : "Allow";
	button.ariaLabel = `${button.textContent}: ${SOURCES[track]}`;
}

function showState(next: State) {
	state = next;
	if (state.startedAt !== startedAt) {
		startedAt = state.startedAt;
		transcript.replaceChildren();
		drafts.me = [];
		drafts.them = [];
		following = true;
		levels.fill(0);
		showLevel(0);
	}
	const done = state.phase === "idle" && state.startedAt !== null;
	get("dot").hidden = state.phase !== "recording";
	get("levels").hidden = state.phase !== "recording";
	copy.hidden = !done;
	get("open").hidden = !done;
	record.textContent =
		state.phase === "recording" ? "Stop" : state.phase === "finishing" ? "Finishing…" : "Start";
	record.disabled = state.phase === "finishing";
	get("warning").hidden = !state.warning;
	get("warning").textContent = state.warning;
	showEmpty();
	showTime();
}

function showChunks({ track, chunks }: { track: Track; chunks: Chunk[] }) {
	showDraft({ track, chunks: [] });
	for (const chunk of chunks) showChunk(chunk);
}

function showDraft({ track, chunks }: { track: Track; chunks: Chunk[] }) {
	for (const row of transcript.querySelectorAll(`.draft-${track}`)) {
		const next = row.nextElementSibling;
		row.remove();
		markTurn(next);
	}
	const before = drafts[track];
	drafts[track] = chunks;
	chunks.forEach((chunk, i) => {
		const row = addRow(chunk);
		row.classList.add("draft", `draft-${track}`);
		row.ariaHidden = "true";
		row.querySelector("button")!.disabled = true;
		// The newest words, and the last ones of the draft before, may still change.
		const words = chunk.text.split(/\s+/);
		const heard = before[i]?.text.split(/\s+/).length ?? 0;
		const same = i < chunks.length - 1 ? words.length : Math.max(0, Math.min(heard, words.length) - 2);
		const rest = document.createElement("span");
		rest.textContent = words.slice(same).join(" ");
		row.querySelector("p")!.replaceChildren(words.slice(0, same).join(" "), same ? " " : "", rest);
	});
	showEmpty();
	if (following) transcript.scrollTop = transcript.scrollHeight;
}

function showChunk(chunk: Chunk) {
	if (get(`chunk-${chunk.id}`)) return;
	addRow(chunk).id = `chunk-${chunk.id}`;
	showEmpty();
	if (following) transcript.scrollTop = transcript.scrollHeight;
}

function addRow(chunk: Chunk): HTMLElement {
	const row = document.createElement("div");
	row.className = "chunk";
	row.dataset.start = String(chunk.start);
	const speaker = speakerOf(chunk);
	row.dataset.speaker = speaker;
	const name = document.createElement("button");
	name.className = "name electrobun-webkit-app-region-no-drag";
	name.title = "Rename";
	name.textContent = nameOf(speaker, names);
	name.addEventListener("click", () => editName(name, speaker));
	const text = document.createElement("p");
	text.textContent = chunk.text;
	const time = document.createElement("time");
	time.textContent = clock(chunk.start);
	row.append(name, time, text);

	// The two tracks finish out of order.
	let before = transcript.lastElementChild as HTMLElement | null;
	while (before && Number(before.dataset.start) > chunk.start) {
		before = before.previousElementSibling as HTMLElement | null;
	}
	if (before) before.after(row);
	else transcript.prepend(row);
	markTurn(row);
	markTurn(row.nextElementSibling);
	return row;
}

function showLevel(level: number) {
	levels.push(level);
	levels.shift();
	// Silence is a dot.
	bars.forEach((bar, i) => {
		bar.style.transform = `scaleY(${Math.max(0.125, levels[i]!)})`;
	});
}

/** The name only shows where the speaker changes. */
function markTurn(row: Element | null) {
	if (!(row instanceof HTMLElement)) return;
	const before = row.previousElementSibling as HTMLElement | null;
	row.classList.toggle("same", before?.dataset.speaker === row.dataset.speaker);
}

function showTranscript(next: Transcript) {
	names = next.names;
	const { scrollTop } = transcript;
	const follow = following;
	transcript.replaceChildren();
	next.chunks.forEach(showChunk);
	showDraft({ track: "me", chunks: drafts.me });
	showDraft({ track: "them", chunks: drafts.them });
	following = follow;
	if (!follow) transcript.scrollTop = scrollTop;
}

function editName(button: HTMLButtonElement, speaker: string) {
	const input = document.createElement("input");
	input.className = "name";
	input.value = names[speaker] ?? "";
	input.placeholder = speaker === "me" ? "Your name" : nameOf(speaker, {});
	input.maxLength = 40;
	input.setAttribute("aria-label", `Name for ${nameOf(speaker, names)}`);
	let done = false;
	const finish = (save: boolean) => {
		if (done) return;
		done = true;
		const name = input.value.trim();
		input.replaceWith(button);
		if (save && name !== (names[speaker] ?? "")) rpc.send.rename({ speaker, name });
	};
	input.addEventListener("keydown", (event) => {
		if (event.key === "Enter" && !event.isComposing) finish(true);
		else if (event.key === "Escape") finish(false);
	});
	input.addEventListener("blur", () => finish(true));
	button.replaceWith(input);
	input.focus();
	input.select();
}

function showEmpty() {
	empty.hidden = transcript.childElementCount > 0 || !get("setup").hidden;
	empty.textContent =
		state.phase === "recording"
			? "Listening…"
			: state.startedAt === null
				? "Ready. Start here or from the menu bar."
				: state.phase === "idle"
					? "Nothing was said"
					: "";
}

function showTime() {
	const seconds = state.startedAt
		? Math.max(0, Math.floor(((state.endedAt ?? Date.now()) - state.startedAt) / 1000))
		: 0;
	get("time").textContent = state.startedAt ? clock(seconds) : "";
}

transcript.addEventListener("scroll", () => {
	following = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 24;
});
record.addEventListener("click", () => {
	if (state.phase === "recording") rpc.send.stop();
	else rpc.send.start();
});
get("setup").addEventListener("submit", (event) => {
	event.preventDefault();
	rpc.send.setUp({ name: get<HTMLInputElement>("name").value });
});
for (const track of ["me", "them"] as const) {
	get(`allow-${track}`).querySelector("button")!.addEventListener("click", () => rpc.send.allow(track));
}
get("open").addEventListener("click", () => rpc.send.openFile());
copy.addEventListener("click", async () => {
	if (!(await rpc.request.copy())) return;
	copy.textContent = "Copied";
	setTimeout(() => {
		copy.textContent = "Copy";
	}, 1500);
});
setInterval(showTime, 500);

const loaded = await rpc.request.load();
showState(loaded.state);
showTranscript(loaded.transcript);
get<HTMLInputElement>("name").value = loaded.name;
showSetup(loaded.setup);
if (loaded.setup) get("name").focus();
