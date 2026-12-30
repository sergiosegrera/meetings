import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Empty, Note } from "@/components/ui/feedback";
import { LevelBars, TranscriptLine } from "@/components/ui/meetings";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sounds } from "@/components/ui/sound";
import { clock, nameOf, speakerOf } from "../shared/types";
import { Setup } from "./setup";
import { rpc, useView } from "./store";

export function App() {
  const { setup, state } = useView();
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Sounds />
      <Header />
      {state.warning && (
        <div role="alert" className="px-4 pb-2 text-xs leading-5">
          <Note>{state.warning}</Note>
        </div>
      )}
      {setup ? <Setup setup={setup} /> : <Transcript />}
    </div>
  );
}

function Header() {
  const { state, setup, levels } = useView();
  const [copied, setCopied] = useState(false);
  const recording = state.phase === "recording";
  const done = state.phase === "idle" && state.startedAt !== null;

  async function copy() {
    if (!(await rpc.request.copy())) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <header className="electrobun-webkit-app-region-drag flex h-11 shrink-0 cursor-default items-center gap-2 px-2 select-none">
      {/* Room for the window's own buttons. */}
      <span aria-hidden className="w-18 shrink-0" />
      {recording && <span aria-label="Recording" className="size-2 rounded-full bg-destructive" />}
      <Time />
      {recording && (
        <div aria-hidden>
          <LevelBars live levels={levels} />
        </div>
      )}
      <div className="electrobun-webkit-app-region-no-drag ml-auto flex gap-1">
        {done && (
          <>
            <Button variant="ghost" onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="ghost" onClick={() => rpc.send.openFile()}>
              Open file
            </Button>
          </>
        )}
        {/* One width in every state, so nothing beside it moves. */}
        {!setup && (
          <Button
            className="w-18"
            data-sound={recording ? undefined : "record"}
            loading={state.phase === "finishing"}
            onClick={() => {
              if (recording) rpc.send.stop();
              else if (state.phase === "idle") rpc.send.start();
            }}
          >
            {state.phase === "idle" ? "Start" : "Stop"}
          </Button>
        )}
      </div>
    </header>
  );
}

function Time() {
  const { startedAt, endedAt } = useView().state;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  if (!startedAt) return null;
  const seconds = Math.max(0, Math.floor(((endedAt ?? now) - startedAt) / 1000));
  return <time className="numeric text-muted-foreground">{clock(seconds)}</time>;
}

function Transcript() {
  const { state, chunks, drafts, names } = useView();
  // The two tracks finish out of order.
  const lines = [
    ...chunks.map((chunk) => ({ chunk, key: `chunk-${chunk.id}`, sure: null })),
    ...[drafts.me, drafts.them].flatMap((track) =>
      track.map((chunk, i) => ({ chunk, key: `draft-${chunk.track}-${i}`, sure: chunk.sure })),
    ),
  ].sort((a, b) => a.chunk.start - b.chunk.start);

  if (lines.length === 0) {
    const empty =
      state.phase === "recording"
        ? { title: "Listening…", detail: "Words show up as they are said." }
        : state.startedAt === null
          ? { title: "Ready", detail: "Start here or from the menu bar." }
          : state.phase === "idle"
            ? { title: "Nothing was said" }
            : null;
    return <main className="flex flex-1 items-center justify-center pb-11">{empty && <Empty art="illustrations/file-audio.png" {...empty} />}</main>;
  }

  return (
    <main aria-live="polite" className="flex min-h-0 flex-1 flex-col">
      {/* A new recording starts at the end again, however far up the last one was read. */}
      <ScrollArea key={state.startedAt} label="Transcript" className="flex-1" contentClassName="px-4 pt-2 pb-4" stickToEnd>
        {lines.map(({ chunk, key, sure }, i) => {
          const speaker = speakerOf(chunk);
          const before = lines[i - 1];
          // The name only shows where the speaker changes.
          const same = before && speakerOf(before.chunk) === speaker;
          const words = sure === null ? [] : chunk.text.split(/\s+/);
          return (
            <div key={key} aria-hidden={sure !== null || undefined} className={i === 0 ? undefined : same ? "mt-1" : "mt-4"}>
              <TranscriptLine
                time={clock(chunk.start)}
                speaker={
                  same
                    ? undefined
                    : {
                        name: nameOf(speaker, names),
                        fallback: speaker === "me" ? "Your name" : nameOf(speaker, {}),
                        // An empty name goes back to the default.
                        onRename: sure === null ? (name) => rpc.send.rename({ speaker, name }) : undefined,
                      }
                }
              >
                {sure === null ? (
                  chunk.text
                ) : (
                  <>
                    {words.slice(0, sure).join(" ")}
                    {sure > 0 && " "}
                    <span className="text-muted-foreground">{words.slice(sure).join(" ")}</span>
                  </>
                )}
              </TranscriptLine>
            </div>
          );
        })}
      </ScrollArea>
    </main>
  );
}
