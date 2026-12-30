"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

export type FileItem = { name: string; src?: string };
type Size = "md" | "sm";

const sizes = { md: "h-24 w-36", sm: "h-14.5 w-21.5" };
const badges: Record<string, string> = { pdf: "bg-accent-red", xlsx: "bg-accent-green", csv: "bg-accent-green", pptx: "bg-accent-orange" };
const titles: Record<string, string> = { xlsx: "bg-accent-green", csv: "bg-accent-green", pptx: "bg-accent-orange" };
const code = new Set(["ts", "tsx", "js", "jsx", "py", "rs", "go", "css", "json", "sh"]);
// Line lengths, so a page without a picture still looks written.
const rows = ["w-4/5", "w-3/4", "w-5/6", "w-3/5", "w-4/5", "w-1/2"];
const codeRows = ["w-1/2", "w-2/3", "w-3/5", "w-1/3", "w-3/4", "w-2/5", "w-3/5"];

/**
 * A file as a small print of itself: its picture when `src` is given, or else a page or source drawn from its name.
 * Paper looks the same in light and dark. `more` covers it with the number of files not shown.
 */
export function FileCard({ name, src, size = "md", more, className }: FileItem & { size?: Size; more?: number; className?: string }) {
  const type = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  const source = code.has(type);
  const small = size === "sm";
  return (
    <div role="img" aria-label={more ? `${more} more files` : name} className={cn("relative shrink-0 rounded-lg bg-paper p-0.5 shadow-float", sizes[size], className)}>
      <div className={cn("relative h-full overflow-hidden rounded-md", source && !src ? "bg-ink" : "bg-paper")}>
        {src ? (
          // A thumbnail at a fixed size, with nothing for an image loader to do.
          // eslint-disable-next-line nextjs/no-img-element
          <img src={src} alt="" className="size-full object-cover" />
        ) : (
          <div className={cn("flex flex-col", small ? "gap-1 p-1.5" : source ? "gap-2 p-2.5" : "gap-1.5 p-3")}>
            {!source && <span className={cn("w-1/2", small ? "mb-1 h-1" : "mb-2 h-2", titles[type] ?? "bg-ink")} />}
            {(source ? codeRows : rows).map((width, index) => (
              <span key={index} className={cn(width, small ? "h-0.5" : "h-1", source ? "bg-paper-line opacity-70" : "bg-paper-line")} />
            ))}
          </div>
        )}
      </div>
      {!src && !small && !more && type !== name && (
        <span className={cn("absolute right-1 bottom-1 rounded-lg px-2 py-0.5 text-xs font-semibold text-on-brand uppercase", badges[type] ?? "bg-ink-soft")}>{type}</span>
      )}
      {!!more && <span className={cn("absolute inset-0 flex items-center justify-end rounded-lg bg-ink/70 pr-6 font-medium text-on-brand", small ? "pr-3 text-sm" : "text-lg")}>+{more}</span>}
    </div>
  );
}

const shownAtMost = 6;

/**
 * Several files as one pile. Pressing it fans them out, and pressing again or Escape gathers them.
 * `read` is the small, faded pile for files already looked at.
 */
export function CardStack({ files, label, read, defaultOpen = false }: { files: FileItem[]; label: string; read?: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const size: Size = read ? "sm" : "md";
  const hidden = files.length > shownAtMost ? files.length - (shownAtMost - 1) : 0;
  const shown = files.slice(0, hidden ? shownAtMost : files.length);
  const card = read ? 86 : 144;
  // How far apart fanned cards sit: wide screens, then phones.
  const [step, narrow] = read ? [42, 30] : [70, 30];
  const spread = (by: number) => `${card + (shown.length - 1) * by + 16}px`;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={label}
      onClick={() => setOpen(!open)}
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      className="flex max-w-full items-center gap-4 rounded-xl px-2 text-left"
    >
      <span
        style={{ "--w": open ? spread(step) : `${card + 16}px`, "--narrow": open ? spread(narrow) : `${card + 16}px` } as React.CSSProperties}
        className={cn("relative block w-(--w) transition-all duration-300 ease-out max-sm:w-(--narrow) motion-reduce:transition-none", read ? "h-20" : "h-36", read && !open && "opacity-60")}
      >
        {/* The read pile fades as one, so its cards never show through each other. */}
        {shown.map((file, index) => {
          // Distance from the middle of the fan. The pile only tips the cards under the first one.
          const t = index - (shown.length - 1) / 2;
          const tip = Math.min(index, 2);
          return (
            <span
              key={file.name}
              style={
                {
                  "--x": `${open ? index * step : tip * (read ? 4 : 7)}px`,
                  "--narrow-x": `${open ? index * narrow : tip * (read ? 4 : 7)}px`,
                  "--y": `${open ? t * t * (read ? 1.5 : 3) : tip * -2}px`,
                  "--turn": `${open ? t * 5 : tip * 2.5}deg`,
                  "--z": shown.length - index,
                } as React.CSSProperties
              }
              className={cn("absolute top-3 left-2 z-(--z) translate-x-(--x) translate-y-(--y) rotate-(--turn) transition-all duration-300 ease-out max-sm:translate-x-(--narrow-x) motion-reduce:transition-none")}
            >
              <FileCard {...file} size={size} more={hidden && index === shown.length - 1 ? hidden : undefined} />
            </span>
          );
        })}
      </span>
      {!open && <span className="text-xs text-muted-foreground">{label}</span>}
    </button>
  );
}
