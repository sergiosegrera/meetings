"use client";

import { ScrollArea as Base, ScrollAreaContent, ScrollAreaScrollbar, ScrollAreaThumb, ScrollAreaViewport } from "@ui-sdk/react/scroll-area";
import { cn } from "@/lib/cn";

/** Everything that scrolls uses this, up and down or sideways. The fade shows only where there is more. */
export function ScrollArea({ label, className, contentClassName, stickToEnd, children }: {
  label: string;
  className?: string;
  contentClassName?: string;
  /** Start at the end and follow new content, for chats and logs. */
  stickToEnd?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Base className={cn("relative flex min-h-0 min-w-0 flex-col", className)} stickToEnd={stickToEnd}>
      <ScrollAreaViewport role="region" aria-label={label} className="fade relative min-h-0 w-full flex-1">
        {/* As wide as the area, so text wraps and max-width works. Wider children still scroll. */}
        <ScrollAreaContent className={cn("!min-w-0", contentClassName)}>{children}</ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar orientation="vertical" className="w-1 opacity-0 data-visible:opacity-100">
        <ScrollAreaThumb className="w-1 rounded-full bg-border" />
      </ScrollAreaScrollbar>
    </Base>
  );
}
