import { X } from "lucide-react";
import { cn } from "@/lib/cn";

// Each end rounds itself. Clipping the group would cut off the focus ring of the button.
const segment = "flex h-7 items-center gap-1.5 bg-muted px-2 pointer-coarse:h-9";

/** A filter in use, read as a phrase: what is filtered, how, and by what. Past two values it counts them. */
export function FilterChip({ label, values, onRemove }: { label: string; values: string[]; onRemove: () => void }) {
  return (
    <span className="flex gap-px text-xs">
      <span className={cn(segment, "rounded-l-lg text-muted-foreground")}>{label}</span>
      <span className={cn(segment, "text-muted-foreground")}>{values.length > 1 ? "is any of" : "is"}</span>
      <span className={segment}>{values.length > 2 ? `${values.length} values` : values.join(", ")}</span>
      <button type="button" aria-label={`Remove ${label} filter`} onClick={onRemove} className={cn(segment, "touch-target relative rounded-r-lg text-muted-foreground")}>
        <X aria-hidden className="size-3.5" />
      </button>
    </span>
  );
}
