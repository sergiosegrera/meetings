import type { RPCSchema } from "electrobun/main";

/** Who a track belongs to: the microphone is "me", the system audio is "them". */
export type Track = "me" | "them";

export interface Chunk {
	id: number;
	/** Seconds from the start of the recording. */
	start: number;
	end: number;
	track: Track;
	/** "1", "2"… for the people on the other side, or null if they weren't told apart. */
	speaker: string | null;
	text: string;
}

/** Names given to speakers, by `speakerOf`. */
export type Names = Record<string, string>;

export interface Transcript {
	chunks: Chunk[];
	names: Names;
}

export const speakerOf = (chunk: Chunk): string => chunk.speaker ?? chunk.track;

export function nameOf(speaker: string, names: Names): string {
	if (names[speaker]) return names[speaker];
	if (speaker === "me") return "Me";
	return speaker === "them" ? "Them" : `Speaker ${speaker}`;
}

const two = (n: number) => String(n).padStart(2, "0");

export function clock(seconds: number): string {
	const s = Math.floor(seconds);
	const minutes = `${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
	return s >= 3600 ? `${Math.floor(s / 3600)}:${minutes}` : minutes;
}

export interface State {
	phase: "idle" | "recording" | "finishing";
	/** Epoch milliseconds. */
	startedAt: number | null;
	endedAt: number | null;
	warning: string | null;
}

/** "ask" is not decided yet, and "unknown" is when macOS doesn't tell. */
export type Access = "granted" | "denied" | "ask" | "unknown";
export type Permissions = Record<Track, Access>;

/** The first run, until your name is set, the permissions are asked and the models are there. */
export interface Setup {
	/** What there is to download. */
	bytes: number;
	/** How much of it is there, or null if it isn't downloading. */
	done: number | null;
	error: string | null;
	permissions: Permissions;
}

export type AppRPC = {
	bun: RPCSchema<{
		requests: {
			load: {
				params: undefined;
				response: { state: State; transcript: Transcript; setup: Setup | null; name: string };
			};
			copy: { params: undefined; response: boolean };
		};
		messages: {
			setUp: { name: string };
			/** Asks for the permission, or opens System Settings if it was denied. */
			allow: Track;
			start: undefined;
			stop: undefined;
			openFile: undefined;
			/** An empty name goes back to the default. */
			rename: { speaker: string; name: string };
		};
	}>;
	webview: RPCSchema<{
		requests: {};
		messages: {
			state: State;
			setup: Setup | null;
			/** Finished chunks, which replace the track's draft. */
			chunks: { track: Track; chunks: Chunk[] };
			/** What is being said, which may still change. */
			draft: { track: Track; chunks: Chunk[] };
			/** How loud the recording is, from 0 to 1. */
			level: number;
			/** Replaces all of it: a speaker was renamed. */
			transcript: Transcript;
		};
	}>;
};
