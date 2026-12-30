import { cn } from "@/lib/cn";
import { InlineEdit } from "./form";

type Speaker = {
  name: string;
  /** What an empty name goes back to. */
  fallback: string;
  /** Without it the name can't be changed. */
  onRename?: (name: string) => void;
};

/** Leave `speaker` out where the one before goes on talking. */
export function TranscriptLine({ time, speaker, children }: { time: string; speaker?: Speaker; children: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <div className="min-w-0 flex-1 wrap-anywhere">
        {speaker && (
          <div className="-ml-2 text-muted-foreground">
            {speaker.onRename ? (
              <InlineEdit label={`Name for ${speaker.name}`} value={speaker.name} placeholder={speaker.fallback} maxLength={40} onValueChange={speaker.onRename} />
            ) : (
              <span className="block h-7 truncate px-2 leading-7 font-medium">{speaker.name}</span>
            )}
          </div>
        )}
        <p>{children}</p>
      </div>
      <span className={cn("numeric shrink-0 text-xs leading-5 text-muted-foreground", speaker && "pt-1")}>{time}</span>
    </div>
  );
}

export function LevelBars({ levels, live }: { levels: number[]; live?: boolean }) {
  return (
    <div role="img" aria-label={live ? "Picking up sound" : "Quiet"} className="flex h-6 items-center gap-0.5">
      {levels.map((level, index) => (
        // The height is the sound itself, which no class can know ahead.
        // oxlint-disable-next-line shadcn/no-inline-styles
        <span key={index} className={cn("w-0.5 rounded-full", live ? "bg-foreground" : "bg-border")} style={{ height: `${Math.max(2, level * 24)}px` }} />
      ))}
    </div>
  );
}
