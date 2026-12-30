import { cn } from "@/lib/cn";
import { InlineEdit } from "./form";

export function TranscriptLine({ time, speaker, children }: { time: string; speaker: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="numeric w-12 shrink-0 pt-1 text-xs text-muted-foreground">{time}</span>
      <div>
        <div className="-ml-2">
          <InlineEdit label={`Speaker at ${time}`} defaultValue={speaker} />
        </div>
        <p>{children}</p>
      </div>
    </div>
  );
}

export function LevelBars({ levels, live }: { levels: number[]; live?: boolean }) {
  return (
    <div role="img" aria-label={live ? "Microphone is picking up sound" : "Microphone is quiet"} className="flex h-6 items-center gap-0.5">
      {levels.map((level, index) => (
        <span key={index} className={cn("w-0.5 rounded-full", live ? "bg-foreground" : "bg-border")} style={{ height: `${Math.max(2, level * 24)}px` }} />
      ))}
    </div>
  );
}
