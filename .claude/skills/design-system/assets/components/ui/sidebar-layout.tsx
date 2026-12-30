"use client";

import { Drawer, DrawerBackdrop, DrawerContent, DrawerTitle, DrawerTrigger } from "@ui-sdk/react/drawer";
import { Menu } from "lucide-react";
import { createContext, useContext, useId, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { buttonClass } from "./button";
import { useSwipe } from "./use-swipe";

const narrowScreen = "(max-width: 767px)";

function watchWidth(notify: () => void) {
  const query = window.matchMedia(narrowScreen);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * A button that opens a column over the page from one side, for where there is no room to keep it beside
 * the page. Choosing a link or a sidebar item closes it.
 */
export function SidebarDrawer({ title, icon: Icon = Menu, side = "left", className, children }: {
  /** Names the button and the drawer for screen readers. */
  title: string;
  icon?: typeof Menu;
  side?: "left" | "right";
  /** Goes on the button, to say from which width it goes because the column is back, such as `md:hidden`. */
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const swipe = useSwipe({ directions: [side], threshold: 60, onSwipe: () => setOpen(false) });
  return (
    <Drawer side={side} open={open} onOpenChange={(next: boolean) => setOpen(next)}>
      <DrawerTrigger aria-label={title} className={cn(buttonClass("ghost", "icon"), "shrink-0", className)}>
        <Icon aria-hidden className="size-4" />
      </DrawerTrigger>
      <DrawerBackdrop />
      <DrawerContent
        // On touch screens a drawer scrolls to close by itself, and must be left to it.
        ref={(el: HTMLElement | null) => (el?.dataset.driver === "scroll-snap" ? undefined : swipe(el))}
        onClick={(event: React.MouseEvent) => (event.target as Element).closest("a, [data-sound-hover]") && setOpen(false)}
        className={cn("flex h-full max-w-[calc(100vw-48px)] flex-col bg-sheet text-foreground shadow-float", side === "left" ? "w-64" : "w-96")}
      >
        <DrawerTitle className="sr-only">{title}</DrawerTitle>
        {children}
      </DrawerContent>
    </Drawer>
  );
}

// The sidebar of a layout that keeps it in a drawer, for the button the page places.
const DrawerSidebar = createContext<{ sidebar: React.ReactNode; title: string } | null>(null);

/** Opens the sidebar on narrow screens. Place it in the header of a `SidebarLayout` with `narrow="drawer"`. */
export function SidebarTrigger({ className }: { className?: string }) {
  const drawer = useContext(DrawerSidebar);
  if (!drawer) return null;
  return (
    <SidebarDrawer title={drawer.title} className={cn("md:hidden", className)}>
      {drawer.sidebar}
    </SidebarDrawer>
  );
}

/**
 * A sidebar beside the page, opened and closed with the small handle at its edge or a two-finger swipe sideways.
 * On narrow screens the sidebar sits above the page and stays, which suits a short row of links. A page that
 * fills the screen takes `narrow="drawer"` and places a `SidebarTrigger`.
 */
export function SidebarLayout({ sidebar, children, saveAs, narrow = "stack", title = "Navigation", className }: {
  sidebar: React.ReactNode;
  children: React.ReactNode;
  /** Remembers whether it was closed, under this name. */
  saveAs?: string;
  /** What becomes of the sidebar on narrow screens. */
  narrow?: "stack" | "drawer";
  /** Names the drawer and its button. */
  title?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(true);
  // Off until someone opens or closes it, so a sidebar saved as closed doesn't slide shut on load.
  const [animated, setAnimated] = useState(false);
  const stacked = useSyncExternalStore(watchWidth, () => window.matchMedia(narrowScreen).matches, () => false);
  const id = useId();

  const toggle = (next: boolean) => {
    setAnimated(true);
    setOpen(next);
    if (!saveAs) return;
    try {
      localStorage.setItem(saveAs, next ? "open" : "closed");
    } catch {
      // Storage is blocked, so the choice lasts as long as the page.
    }
  };

  // Before the browser draws, so arriving from another page shows no open sidebar first.
  useLayoutEffect(() => {
    if (!saveAs) return;
    try {
      setOpen(localStorage.getItem(saveAs) !== "closed");
    } catch {
      // Blocked storage has nothing to restore.
    }
  }, [saveAs]);

  const swipe = useSwipe({
    directions: stacked ? [] : [open ? "left" : "right"],
    onSwipe: () => toggle(!open),
  });

  const closed = !open && !stacked;
  const slide = animated && "transition-all duration-200 ease-out motion-reduce:transition-none";

  return (
    <div ref={swipe} className={cn("flex min-h-0 min-w-0 flex-col md:flex-row", className)}>
      <div id={id} inert={closed} data-closed={open ? undefined : ""} suppressHydrationWarning className={cn("flex shrink-0 flex-col overflow-hidden md:w-56 md:data-closed:w-0", narrow === "drawer" && "max-md:hidden", slide)}>
        {/* Keeps its width while closing, so rows are covered instead of reflowing. */}
        <div className="flex min-h-0 flex-1 flex-col md:w-56">{sidebar}</div>
      </div>
      {/* A loaded page draws before React runs, so this closes a sidebar saved as closed first. The server
          sends it as a script; on the client it is plain text, which React accepts without running. */}
      {saveAs && (
        <script
          type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem(${JSON.stringify(saveAs).replace(/</g, "\\u003c")})==="closed")document.currentScript.previousElementSibling.setAttribute("data-closed","")}catch{}` }}
        />
      )}
      <button
        type="button"
        aria-label={open ? "Close sidebar" : "Open sidebar"}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => toggle(!open)}
        className="group/handle touch-target relative z-10 -mx-1 flex h-14 w-4 shrink-0 items-center justify-center self-center rounded-full max-md:hidden"
      >
        <span aria-hidden className="h-8 w-1 rounded-full bg-border group-hover/handle:bg-muted-foreground" />
      </button>
      <DrawerSidebar value={narrow === "drawer" ? { sidebar, title } : null}>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
      </DrawerSidebar>
    </div>
  );
}
