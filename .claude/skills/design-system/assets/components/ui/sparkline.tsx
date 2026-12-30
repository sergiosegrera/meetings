import { cn } from "@/lib/cn";

const colors = {
  foreground: "text-foreground",
  muted: "text-muted-foreground",
  blue: "text-accent-blue",
  purple: "text-accent-purple",
  cyan: "text-accent-cyan",
  green: "text-accent-green",
  yellow: "text-accent-yellow",
  orange: "text-accent-orange",
  red: "text-accent-red",
};

/**
 * A trend small enough to sit beside a number or in a table row: no axes, key or tooltip.
 * It spans from the lowest value to the highest, so it shows shape, not size.
 * Size it with `className`. `label` says what it shows to screen readers.
 */
export function Sparkline({ values, label, color = "foreground", area, className }: { values: number[]; label: string; color?: keyof typeof colors; area?: boolean; className?: string }) {
  const min = Math.min(...values);
  const range = Math.max(...values) - min;
  // 1 unit is kept clear above and below, so the line is never cut in half. A flat series sits in the middle.
  const points = values.map((value, i) => `${(i / Math.max(values.length - 1, 1)) * 100},${range ? 23 - ((value - min) / range) * 22 : 12}`).join(" ");
  return (
    <svg role="img" aria-label={label} viewBox="0 0 100 24" preserveAspectRatio="none" className={cn("inline-block shrink-0 overflow-visible", colors[color], className ?? "h-6 w-20")}>
      {area && <polygon points={`0,24 ${points} 100,24`} fill="currentColor" className="opacity-15" />}
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
