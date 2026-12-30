import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Illustration, ProgressBar } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/form";
import type { Access, Setup as SetupState, Track } from "../shared/types";
import { rpc, useView } from "./store";

const SOURCES: Record<Track, { label: string; source: string }> = {
  me: { label: "Microphone", source: "microphone" },
  them: { label: "System audio", source: "system audio" },
};

const megabytes = (bytes: number) => Math.round(bytes / 1e6);

/** The first run: your name, the permissions, and the download. */
export function Setup({ setup }: { setup: SetupState }) {
  const [name, setName] = useState(useView().name);
  const downloading = setup.done !== null;
  const note = downloading
    ? `Downloading the speech models: ${megabytes(setup.done!)} of ${megabytes(setup.bytes)} MB`
    : (setup.error ?? (setup.bytes ? `This downloads the speech models once, ${megabytes(setup.bytes)} MB.` : ""));

  return (
    <form
      className="m-auto flex w-full max-w-md flex-col gap-4 px-8 py-4"
      onSubmit={(event) => {
        event.preventDefault();
        rpc.send.setUp({ name });
      }}
    >
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-serif text-2xl">Welcome to Meetings</h1>
          <p className="text-xs leading-5 text-muted-foreground">
            Records both sides of a call and writes down who said what. Everything stays on this computer.
          </p>
        </div>
        <Illustration size="sm" src="illustrations/bubbles.png" />
      </div>
      <Field label="Your name">
        <Input
          autoFocus
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          placeholder="Me"
          disabled={downloading}
        />
      </Field>
      <ul>
        <Permission track="me" access={setup.permissions.me} />
        <Permission track="them" access={setup.permissions.them} />
      </ul>
      <div>
        {/* The bar takes the button's place, so nothing moves. */}
        <div className="flex h-9 items-center">
          {downloading ? (
            <ProgressBar label="Download" value={setup.bytes ? (100 * setup.done!) / setup.bytes : 100} />
          ) : (
            <Button type="submit" size="lg" className="w-full">
              Continue
            </Button>
          )}
        </div>
        <p role="status" className="numeric mt-2 h-10 text-xs leading-5 text-muted-foreground">
          {note}
        </p>
      </div>
    </form>
  );
}

function Permission({ track, access }: { track: Track; access: Access }) {
  if (access === "unknown") return null;
  const { label, source } = SOURCES[track];
  const action = access === "denied" ? "Open Settings" : "Allow";
  return (
    <li className="flex h-9 items-center justify-between">
      {label}
      {access === "granted" ? (
        <span className="text-muted-foreground">Allowed</span>
      ) : (
        <Button variant="secondary" size="sm" aria-label={`${action}: ${source}`} onClick={() => rpc.send.allow(track)}>
          {action}
        </Button>
      )}
    </li>
  );
}
