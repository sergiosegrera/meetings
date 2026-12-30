"use client";

import { Progress, ProgressIndicator, ProgressTrack } from "@ui-sdk/react/progress";
import { Toast, ToastDescription, ToastRegion, ToastTitle, toast } from "@ui-sdk/react/toast";
import { Info, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { useSwipe } from "./use-swipe";

export function Note({ children }: { children: React.ReactNode }) {
  return (
    <div role="note" className="flex items-start gap-2 rounded-xl bg-muted p-3">
      <Info aria-hidden className="mt-0.5 size-4 text-muted-foreground" />
      <div>{children}</div>
    </div>
  );
}

export { toast };

// Newest in front, older ones peeking out above it. Hover or focus spreads the stack out, 8px apart.
const stack = "fixed m-4 h-(--toast-front-height) w-80 max-w-[calc(100vw-32px)] data-expanded:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*8px)]";

const card = cn(
  "absolute inset-x-0 bottom-0 z-[calc(100-var(--toast-index))] h-(--toast-height) overflow-hidden rounded-xl bg-popover p-3 text-foreground shadow-float select-none",
  "[--y:calc(var(--toast-index)*-8px)] [translate:var(--toast-swipe-x,0px)_calc(var(--y)+var(--toast-swipe-y,0px))] [scale:calc(1-var(--toast-index)*0.05)]",
  "not-data-front:not-data-expanded:h-(--toast-front-height) data-expanded:[--y:calc((var(--toast-offset)+var(--toast-index)*8px)*-1)] data-expanded:[scale:1]",
  "transition-all duration-300 ease-out data-starting-style:transition-none data-swiping:transition-none motion-reduce:transition-opacity",
  "data-starting-style:data-front:[--y:100%] data-starting-style:not-data-front:opacity-0 data-ending-style:opacity-0",
  // A swiped toast leaves the way it was pushed, instead of fading where it was let go.
  "data-[swipe-direction=right]:data-ending-style:[translate:calc(100%+16px)_var(--y)] data-[swipe-direction=down]:data-ending-style:[translate:0_100%]",
);

function SwipeToast({ id, dismissible }: { id: string; dismissible: boolean }) {
  const swipe = useSwipe({
    // Toward the edges a toast can leave by.
    directions: dismissible ? ["right", "down"] : [],
    threshold: 60,
    follow: (el, distance, direction) => {
      el.toggleAttribute("data-swiping", distance > 0);
      el.style.setProperty("--toast-swipe-x", `${direction === "right" ? distance : 0}px`);
      el.style.setProperty("--toast-swipe-y", `${direction === "down" ? distance : 0}px`);
    },
    onSwipe: (direction, el) => {
      el.removeAttribute("data-swiping");
      el.setAttribute("data-swipe-direction", direction);
      toast.dismiss(id);
    },
  });
  return (
    <Toast ref={swipe} className={card}>
      <ToastTitle className="font-medium" />
      <ToastDescription className="text-muted-foreground" />
    </Toast>
  );
}

export function Toaster() {
  return (
    <ToastRegion className={stack}>
      {(item) => <SwipeToast id={item.id} dismissible={item.dismissible !== false} />}
    </ToastRegion>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <LoaderCircle role="status" aria-label={label} className="size-4 animate-spin" />;
}

export function ProgressBar({ value, label, color = "foreground" }: { value: number; label: string; color?: string }) {
  return (
    <Progress value={value} aria-label={label} className="w-full">
      <ProgressTrack className="h-1 overflow-hidden rounded-full bg-border">
        <ProgressIndicator className="h-full transition-all duration-300 ease-out motion-reduce:transition-none" style={{ background: `var(--${color})` }} />
      </ProgressTrack>
    </Progress>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-lg bg-card ${className}`} />;
}

// The only two sizes. A drawing fits inside the box whatever its shape.
const illustrationSizes = { sm: "size-24", md: "h-32 w-48" };

/** A line drawing in the text color, so it follows the theme. md for a page or empty state, sm beside a heading. */
export function Illustration({ src, size = "md" }: { src: string; size?: keyof typeof illustrationSizes }) {
  return <div aria-hidden className={`shrink-0 bg-foreground mask-contain mask-center mask-(--art) mask-no-repeat ${illustrationSizes[size]}`} style={{ "--art": `url(${src})` } as React.CSSProperties} />;
}

export function Empty({ title, detail, art }: { title: string; detail: string; art?: string }) {
  return (
    <div className="flex w-full flex-col items-center py-10 text-center">
      {art && (
        <div className="mb-4">
          <Illustration src={art} />
        </div>
      )}
      <p className="font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}
