"use client";

import { useAsyncOptions } from "@ui-sdk/react/async-options";
import { Command, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList } from "@ui-sdk/react/command";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog";
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle, DrawerTrigger } from "@ui-sdk/react/drawer";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip";
import { Ban, Check, Maximize2, Share, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn, popupMotion } from "@/lib/cn";
import { ScrollArea } from "./scroll-area";
import { Button, buttonClass } from "./button";
import { useSwipe } from "./use-swipe";

const floating = "rounded-xl bg-popover text-foreground shadow-float";
const popup = cn(floating, popupMotion);
const row = "flex h-8 items-center justify-between gap-4 rounded-lg px-2 data-highlighted:bg-border pointer-coarse:h-11";

/** Touch has no hover, so holding a finger on a control shows its tip and doesn't press it. */
function useLongPress(show: () => void, hide: () => void) {
  const held = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const end = () => {
    clearTimeout(timer.current);
    if (!held.current) return;
    // The click that follows the release must not reach the control. It arrives before the timer below.
    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => document.removeEventListener("click", swallow, { capture: true }), 100);
    // Stays long enough to read after the finger lifts.
    timer.current = setTimeout(() => {
      held.current = false;
      hide();
    }, 1500);
  };

  return {
    held,
    props: {
      "data-hold": "",
      onPointerDown: (event: React.PointerEvent) => {
        clearTimeout(timer.current);
        held.current = false;
        if (event.pointerType !== "touch") return;
        timer.current = setTimeout(() => {
          held.current = true;
          show();
        }, 500);
      },
      onPointerUp: end,
      // A scroll takes the finger over.
      onPointerCancel: end,
      onContextMenu: (event: React.MouseEvent) => {
        if (window.matchMedia("(pointer: coarse)").matches) event.preventDefault();
      },
    },
  };
}

/** Wraps any control that passes its props on to the element it renders. */
export function Hint({ label, shortcut, children }: { label: string; shortcut?: string; children: React.ReactElement }) {
  const [open, setOpen] = useState(false);
  const hold = useLongPress(() => setOpen(true), () => setOpen(false));
  return (
    <Tooltip
      open={open}
      onOpenChange={(next, details) => {
        // Lifting the finger is not a press on the control, so it leaves the tip showing.
        if (!next && hold.held.current) details.cancel();
        else setOpen(next);
      }}
    >
      <TooltipTrigger render={children} {...hold.props} />
      <TooltipContent className={cn(popupMotion, "flex items-center gap-2 rounded-lg bg-foreground px-2 py-1 text-xs text-background data-instant:transition-none")}>
        {label}
        {shortcut && <TooltipShortcut className="opacity-60">{shortcut}</TooltipShortcut>}
      </TooltipContent>
    </Tooltip>
  );
}

export function ActionMenu({ trigger, items }: { trigger: string; items: { label: string; destructive?: boolean }[] }) {
  return (
    <Menu>
      <MenuTrigger className={buttonClass("secondary")}>{trigger}</MenuTrigger>
      <MenuContent className={cn(popup, "w-44 p-1")}>
        {items.map((item) => (
          <MenuItem key={item.label} value={item.label} className={cn(row, item.destructive && "text-destructive")}>
            {item.label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

export function ConfirmDialog({ trigger, title, description, variant = "secondary" }: { trigger: string; title: string; description: string; variant?: "primary" | "secondary" }) {
  return (
    <Dialog>
      <DialogTrigger className={buttonClass(variant)}>{trigger}</DialogTrigger>
      <DialogBackdrop />
      <DialogContent className={cn(popup, "fixed inset-0 z-50 m-auto h-fit w-105 max-w-[calc(100vw-32px)] p-4")}>
        <DialogTitle className="font-medium">{title}</DialogTitle>
        <DialogDescription className="mt-2 text-muted-foreground">{description}</DialogDescription>
        <div className="mt-4 flex justify-end gap-2">
          <DialogClose className={buttonClass("ghost")}>Cancel</DialogClose>
          <DialogClose className={buttonClass()}>Confirm</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Lets two fingers on a trackpad push a drawer back where it came from. The library moves the drawer
 * with `translate`, so this only asks it to close and leaves the animation to it.
 */
function useSwipeAway(toward: "right" | "down") {
  const [open, setOpen] = useState(false);
  const swipe = useSwipe({ directions: [toward], threshold: 60, onSwipe: () => setOpen(false) });
  return {
    root: { open, onOpenChange: (next: boolean) => setOpen(next) },
    // On touch screens a sheet scrolls to close by itself, and must be left to it.
    swipe: (el: HTMLElement | null) => (el?.dataset.driver === "scroll-snap" ? undefined : swipe(el)),
  };
}

export function SideDrawer({ trigger, title, header, children }: { trigger: string; title: string; header?: React.ReactNode; children: React.ReactNode }) {
  const { root, swipe } = useSwipeAway("right");
  return (
    <Drawer side="right" {...root}>
      <DrawerTrigger className={buttonClass("secondary")}>{trigger}</DrawerTrigger>
      <DrawerBackdrop />
      <DrawerContent ref={swipe} className="m-2 flex h-[calc(100%-16px)] w-140 max-w-[calc(100vw-16px)] flex-col gap-4 rounded-xl bg-sheet p-4 text-foreground shadow-float">
        <div className="flex items-center gap-2">
          <DrawerTitle className="font-medium">{title}</DrawerTitle>
          <div className="flex-1">{header}</div>
          <Button variant="secondary" size="icon" aria-label="Expand">
            <Maximize2 className="size-4" />
          </Button>
          <Button variant="secondary" size="icon" aria-label="Share">
            <Share className="size-4" />
          </Button>
          <DrawerClose aria-label="Close" className={buttonClass("secondary", "icon")}>
            <X className="size-4" />
          </DrawerClose>
        </div>
        <ScrollArea label={title} className="flex-1">{children}</ScrollArea>
      </DrawerContent>
    </Drawer>
  );
}

export function BottomSheet({ trigger, title, children }: { trigger: string; title: string; children: React.ReactNode }) {
  const { root, swipe } = useSwipeAway("down");
  return (
    <Drawer side="bottom" {...root}>
      <DrawerTrigger className={buttonClass("secondary")}>{trigger}</DrawerTrigger>
      <DrawerBackdrop />
      <DrawerContent ref={swipe} className="sheet-bleed mx-auto w-full max-w-105 rounded-t-xl bg-sheet px-5 pt-3 pb-8 text-foreground">
        <div aria-hidden className="mx-auto mb-4 h-1 w-8 rounded-full bg-border" />
        <DrawerTitle className="sr-only">{title}</DrawerTitle>
        {children}
      </DrawerContent>
    </Drawer>
  );
}

type CommandGroups = { label: string; items: { label: string; shortcut?: string }[] }[];

function CommandGroupList({ groups }: { groups: CommandGroups }) {
  return groups.map((group) => (
    <CommandGroup key={group.label}>
      <CommandGroupLabel className="block px-2 py-1 text-xs text-muted-foreground">{group.label}</CommandGroupLabel>
      {group.items.map((item) => (
        <CommandItem key={item.label} value={item.label} className={row}>
          {item.label}
          <span className="text-xs text-muted-foreground">{item.shortcut}</span>
        </CommandItem>
      ))}
    </CommandGroup>
  ));
}

const commandInput = "h-10 w-full bg-transparent px-2 outline-none placeholder:text-muted-foreground";

export function CommandPalette({ groups }: { groups: CommandGroups }) {
  return (
    <Command className={cn(floating, "w-105 max-w-full p-1")}>
      <CommandInput aria-label="Search" placeholder="Search..." className={commandInput} />
      <CommandEmpty className="px-2 text-muted-foreground not-empty:py-3">Nothing matches.</CommandEmpty>
      <CommandList>
        <CommandGroupList groups={groups} />
      </CommandList>
    </Command>
  );
}

/**
 * A command menu whose results come from a search. `load` runs once typing pauses, and a newer search cancels
 * the last one. The last results stay, faded, while the next ones load.
 */
export function AsyncCommandPalette({ load }: { load: (query: string, options: { signal: AbortSignal }) => Promise<CommandGroups> }) {
  const results = useAsyncOptions(load, { immediate: true });
  const busy = results.status === "loading";
  return (
    <Command filter={false} status={results.status} onQueryChange={(query) => results.setQuery(query)} className={cn(floating, "w-105 max-w-full p-1")}>
      <CommandInput aria-label="Search" placeholder="Search..." className={commandInput} />
      <p role="status" className="px-2 text-muted-foreground not-empty:py-3">
        {results.status === "error" ? "Couldn’t load the results" : busy && !results.items.length ? "Searching…" : !busy && !results.items.length ? "Nothing matches." : ""}
      </p>
      <CommandList className={cn(busy && "opacity-40")}>
        <CommandGroupList groups={results.items} />
      </CommandList>
    </Command>
  );
}

export const swatches = ["muted-foreground", "accent-red", "accent-orange", "accent-yellow", "accent-green", "accent-cyan", "accent-blue", "accent-purple", "brand"];

export function ColorPicker() {
  const [color, setColor] = useState<string | null>("accent-purple");
  return (
    <Popover>
      <PopoverTrigger className={buttonClass("secondary")}>
        <span className="size-3 rounded-full" style={{ background: color ? `var(--${color})` : "var(--background)" }} />
        Color
      </PopoverTrigger>
      <PopoverContent aria-label="Pick a color" className={cn(popup, "p-3")}>
        <div className="flex gap-2 pointer-coarse:grid pointer-coarse:grid-cols-5">
          {swatches.map((name) => (
            <button
              key={name}
              type="button"
              aria-label={name.replace("accent-", "")}
              aria-pressed={color === name}
              onClick={() => setColor(name)}
              className="touch-target relative grid size-6 place-items-center rounded-full text-on-brand pointer-coarse:size-9"
              style={{ background: `var(--${name})` }}
            >
              {color === name && <Check className="size-3" />}
            </button>
          ))}
        </div>
        <Button variant="ghost" className="mt-2 w-full" icon={<Ban aria-hidden className="size-4" />} onClick={() => setColor(null)}>
          Reset color
        </Button>
      </PopoverContent>
    </Popover>
  );
}
