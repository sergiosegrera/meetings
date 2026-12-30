"use client";

import { Progress, ProgressIndicator, ProgressTrack } from "@ui-sdk/react/progress";
import { Info } from "lucide-react";

export function Note({ children }: { children: React.ReactNode }) {
  return (
    <div role="note" className="flex items-start gap-2 rounded-xl bg-muted p-3">
      <Info aria-hidden className="mt-0.5 size-4 text-muted-foreground" />
      <div>{children}</div>
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <Progress value={value} aria-label={label} className="w-full">
      <ProgressTrack className="h-1 overflow-hidden rounded-full bg-border">
        <ProgressIndicator className="h-full bg-foreground transition-all duration-300 ease-out motion-reduce:transition-none" />
      </ProgressTrack>
    </Progress>
  );
}

// The only two sizes. A drawing fits inside the box whatever its shape.
const illustrationSizes = { sm: "size-24", md: "h-32 w-48" };

/** A line drawing in the text color, so it follows the theme. md for an empty state, sm beside a heading. */
export function Illustration({ src, size = "md" }: { src: string; size?: keyof typeof illustrationSizes }) {
  return <div aria-hidden className={`shrink-0 bg-foreground mask-contain mask-center mask-(--art) mask-no-repeat ${illustrationSizes[size]}`} style={{ "--art": `url(${src})` } as React.CSSProperties} />;
}

export function Empty({ title, detail, art }: { title: string; detail?: string; art?: string }) {
  return (
    <div className="flex w-full flex-col items-center px-4 text-center">
      {art && (
        <div className="mb-4">
          <Illustration src={art} />
        </div>
      )}
      <p className="font-medium">{title}</p>
      {detail && <p className="text-xs leading-5 text-muted-foreground">{detail}</p>}
    </div>
  );
}
