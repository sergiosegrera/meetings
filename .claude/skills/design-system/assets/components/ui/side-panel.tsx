"use client";

import { X } from "lucide-react";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { useSwipe } from "./use-swipe";

/**
 * A panel over the right side of the page, which stays usable beside it. Drag the handle to size it.
 * Clicking the handle, a two-finger swipe right, Escape or the close button closes it.
 * The parent must be `relative` and clip its overflow.
 */
export function SidePanel({ open, onOpenChange, title, children, footer, defaultWidth = 360, minWidth = 280, maxWidth = 560, className }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  /** Stays at the bottom while the rest scrolls, such as a comment box. */
  footer?: ReactNode;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  className?: string;
}) {
  const [width, setWidth] = useState(defaultWidth);
  const [dragging, setDragging] = useState(false);
  // Where the drag began, and whether it moved, which tells a drag from a click.
  const drag = useRef<{ x: number; width: number } | null>(null);
  const moved = useRef(false);
  const fit = (next: number) => Math.min(maxWidth, Math.max(minWidth, next));
  const close = () => onOpenChange(false);
  const swipe = useSwipe({
    directions: ["right"],
    threshold: 60,
    onSwipe: (_, el) => {
      el.style.translate = "";
      close();
    },
    follow: (el, distance) => {
      el.style.translate = distance ? `${distance}px` : "";
    },
  });

  const release = () => {
    drag.current = null;
    setDragging(false);
  };

  return (
    <aside
      ref={swipe}
      aria-label={title}
      inert={!open}
      onKeyDown={(event) => event.key === "Escape" && !event.defaultPrevented && close()}
      style={{ "--panel-width": `${width}px` } as CSSProperties}
      className={cn(
        "absolute inset-y-0 right-0 z-20 flex w-(--panel-width) max-w-full flex-col bg-sheet",
        !open && "invisible translate-x-full",
        !dragging && "transition-all duration-200 ease-out motion-reduce:transition-none",
        className,
      )}
    >
      <button
        type="button"
        aria-label={`Resize or close ${title}`}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, width };
          moved.current = false;
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const from = drag.current;
          if (!from) return;
          // A few pixels of wobble is still a click.
          if (Math.abs(from.x - event.clientX) > 2) moved.current = true;
          if (moved.current) setWidth(fit(from.width + from.x - event.clientX));
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onClick={(event) => {
          // A key press has no drag before it.
          if (event.detail === 0 || !moved.current) close();
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          setWidth(fit(width + (event.key === "ArrowLeft" ? 24 : -24)));
        }}
        className="group/handle touch-target absolute top-1/2 -left-2 z-10 flex h-14 w-4 -translate-y-1/2 cursor-col-resize touch-none items-center justify-center rounded-full"
      >
        <span aria-hidden className={cn("h-8 w-1 rounded-full group-hover/handle:bg-muted-foreground", dragging ? "bg-muted-foreground" : "bg-border")} />
      </button>
      <header className="flex h-14 shrink-0 items-center gap-2 px-4">
        <h2 className="min-w-0 flex-1 truncate text-xl font-semibold">{title}</h2>
        <Button variant="ghost" size="icon" aria-label={`Close ${title}`} onClick={close}>
          <X className="size-4" />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pb-4">{children}</div>
      {footer && <div className="shrink-0 px-4 pb-4">{footer}</div>}
    </aside>
  );
}
