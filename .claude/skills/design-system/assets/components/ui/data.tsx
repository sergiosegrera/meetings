"use client";

import { Avatar as AvatarBase, AvatarFallback, AvatarImage } from "@ui-sdk/react/avatar";
import { Collapsible as CollapsibleBase, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { Waterfall, WaterfallBar, WaterfallRow, WaterfallRowHeader, type WaterfallData } from "@ui-sdk/react/waterfall";
import { ChevronDown, CircleAlert, CircleCheck, Eye, FileText, Check } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { CheckCircle } from "./form";

const avatarSizes = { 16: "size-4 rounded-sm text-[9px]/4", 20: "size-5 rounded-sm text-[8px]/5", 24: "size-6 rounded-sm text-[9px]", 32: "size-8 rounded-lg text-xs", 40: "size-10 rounded-lg text-sm" };

export function Avatar({ initials = "SS", src, size = 32, alt }: { initials?: string; src?: string; size?: keyof typeof avatarSizes; alt: string }) {
  return (
    <AvatarBase className={cn("inline-grid shrink-0 place-items-center overflow-hidden bg-card font-medium", avatarSizes[size])}>
      {src && <AvatarImage src={src} alt={alt} className="size-full object-cover" />}
      <AvatarFallback>{initials}</AvatarFallback>
    </AvatarBase>
  );
}

export function Chip({ children, tone }: { children: React.ReactNode; tone?: "error" }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-lg px-2 text-xs font-medium", tone ? "bg-tint text-destructive" : "bg-muted")}>
      <FileText aria-hidden className="size-3" />
      {children}
    </span>
  );
}

export const statuses = {
  review: { label: "Needs review", icon: CircleAlert, class: "bg-tint-orange text-accent-orange" },
  reviewing: { label: "In review", icon: Eye, class: "bg-tint-blue text-accent-blue" },
  reviewed: { label: "Reviewed", icon: CircleCheck, class: "bg-tint-green text-accent-green" },
};

export function StatusTag({ status }: { status: keyof typeof statuses }) {
  const { label, icon: Icon, class: tone } = statuses[status];
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-lg px-2 text-xs font-medium", tone)}>
      <Icon aria-hidden className="size-3" />
      {label}
    </span>
  );
}

export function Collapsible({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <CollapsibleBase>
      <CollapsibleTrigger className="touch-target group relative -my-1 flex h-6 items-center gap-1 text-xs text-muted-foreground">
        {summary}
        <ChevronDown aria-hidden className="size-3 transition-transform group-data-panel-open:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden text-xs text-muted-foreground transition-all duration-200 ease-out data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none">
        {/* Padding sits inside, so the panel can close to nothing. */}
        <div className="pt-1 pl-2">{children}</div>
      </CollapsiblePanel>
    </CollapsibleBase>
  );
}

export function StatCard({ label, value, change, good, className }: { label: string; value: string; change: string; good?: boolean; className?: string }) {
  return (
    <div className={cn("rounded-xl bg-muted p-3", className ?? "w-56")}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="numeric text-3xl leading-9 font-semibold">{value}</p>
      <p className={cn("text-xs", good ? "text-accent-green" : "text-accent-red")}>{change}</p>
    </div>
  );
}

export type Span = { value: string; label: string; kind: string; color: string; start: number; duration: number; level?: number };

const seconds = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`);

/** Few lines: no gridlines or tree lines, nesting is indentation. */
export function Timeline({ spans, label, fill }: { spans: Span[]; label: string; fill?: boolean }) {
  const items: WaterfallData = spans.map(({ value, label, start, duration }) => ({ value, label, start, duration }));
  return (
    <Waterfall aria-label={label} items={items} defaultValue={spans[0]?.value} className={cn("w-full max-w-160", fill && "max-w-none")}>
      {spans.map((span) => (
        <WaterfallRow key={span.value} value={span.value} className="grid h-7 pointer-coarse:h-11 grid-cols-[220px_1fr_64px] items-center rounded-lg data-selected:bg-muted">
          <WaterfallRowHeader className="flex items-center gap-2 overflow-hidden whitespace-nowrap" style={{ paddingLeft: 8 + (span.level ?? 0) * 12 }}>
            <span className="rounded-sm bg-muted px-1.5 font-mono text-xs" style={{ color: `var(--${span.color})` }}>
              {span.kind}
            </span>
            {span.label}
          </WaterfallRowHeader>
          <WaterfallBar className="relative block h-full">
            <span
              className="absolute inset-y-1.5 min-w-0.5 rounded-sm"
              style={{ left: "var(--waterfall-start)", width: "var(--waterfall-size)", background: `var(--${span.color})` }}
            />
          </WaterfallBar>
          <span aria-hidden className="numeric pr-2 text-right text-xs text-muted-foreground">{seconds(span.duration)}</span>
        </WaterfallRow>
      ))}
    </Waterfall>
  );
}

/** Something to get done: its check, a title, one line of detail and who has it. Stack them 2px apart. */
export function ActionItem({
  title,
  description,
  assignee,
  defaultChecked = false,
  onCheckedChange,
}: {
  title: string;
  description?: string;
  assignee?: { name: string; src?: string };
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <div className="flex w-full items-start gap-3 py-2 pointer-coarse:min-h-11">
      <CheckCircle
        label={title}
        checked={checked}
        onCheckedChange={(next) => {
          setChecked(next === true);
          onCheckedChange?.(next === true);
        }}
      />
      <div className="min-w-0 flex-1">
        <p className={cn("truncate font-medium", checked && "text-muted-foreground")}>{title}</p>
        {description && <p className="truncate text-xs leading-5 text-muted-foreground">{description}</p>}
      </div>
      {assignee && (
        <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
          <Avatar size={20} alt="" src={assignee.src} initials={assignee.name.split(" ").map((part) => part[0]).join("").slice(0, 2)} />
          {/* Small screens keep the avatar only, leaving the room to the text. */}
          <span className="max-sm:sr-only">{assignee.name}</span>
        </span>
      )}
    </div>
  );
}

export function DetailList({ rows }: { rows: { icon: typeof Check; text: React.ReactNode; label: string }[] }) {
  return (
    <dl className="flex flex-col gap-3">
      {rows.map(({ icon: Icon, text, label }) => (
        <div key={label} className="flex items-center gap-2">
          <dt className="text-muted-foreground">
            <Icon aria-hidden className="size-4" />
            <span className="sr-only">{label}</span>
          </dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}
