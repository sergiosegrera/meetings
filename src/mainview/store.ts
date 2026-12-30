import { Electroview } from "electrobun/view";
import { useSyncExternalStore } from "react";
import type { AppRPC, Chunk, Names, Setup, State, Track, Transcript } from "../shared/types";

/** A chunk that may still change. Its first `sure` words are not expected to. */
export type Draft = Chunk & { sure: number };

export interface View {
  state: State;
  setup: Setup | null;
  chunks: Chunk[];
  /** What is being said, by track. */
  drafts: Record<Track, Draft[]>;
  names: Names;
  /** The last few seconds of sound, newest on the right. */
  levels: number[];
  /** Your name, as saved before. */
  name: string;
}

const silence = (): number[] => Array(24).fill(0);

let view: View = {
  state: { phase: "idle", startedAt: null, endedAt: null, warning: null },
  setup: null,
  chunks: [],
  drafts: { me: [], them: [] },
  names: {},
  levels: silence(),
  name: "",
};
const listeners = new Set<() => void>();

function update(changes: Partial<View>) {
  view = { ...view, ...changes };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useView = () => useSyncExternalStore(subscribe, () => view);

function showState(state: State) {
  if (state.startedAt === view.state.startedAt) update({ state });
  else update({ state, chunks: [], drafts: { me: [], them: [] }, levels: silence() });
}

function showDraft({ track, chunks }: { track: Track; chunks: Chunk[] }) {
  const before = view.drafts[track];
  const drafts = chunks.map((chunk, i) => {
    // The newest words, and the last ones of the draft before, may still change.
    const words = chunk.text.split(/\s+/).length;
    const heard = before[i]?.text.split(/\s+/).length ?? 0;
    const sure = i < chunks.length - 1 ? words : Math.max(0, Math.min(heard, words) - 2);
    return { ...chunk, sure };
  });
  update({ drafts: { ...view.drafts, [track]: drafts } });
}

function showChunks({ track, chunks }: { track: Track; chunks: Chunk[] }) {
  const known = new Set(view.chunks.map((chunk) => chunk.id));
  update({
    chunks: [...view.chunks, ...chunks.filter((chunk) => !known.has(chunk.id))],
    drafts: { ...view.drafts, [track]: [] },
  });
}

const showTranscript = ({ chunks, names }: Transcript) => update({ chunks, names });
const showLevel = (level: number) => update({ levels: [...view.levels.slice(1), level] });
const showSetup = (setup: Setup | null) => update({ setup });

export const rpc = Electroview.defineRPC<AppRPC>({
  handlers: {
    requests: {},
    messages: { state: showState, setup: showSetup, chunks: showChunks, draft: showDraft, transcript: showTranscript, level: showLevel },
  },
});

/** Opens the channel to the main process and shows what it has. */
export async function connect() {
  new Electroview({ rpc });
  const loaded = await rpc.request.load();
  showState(loaded.state);
  showTranscript(loaded.transcript);
  update({ name: loaded.name, setup: loaded.setup });
}
