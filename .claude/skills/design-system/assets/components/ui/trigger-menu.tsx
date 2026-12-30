"use client";

import { type TriggerDefinition, type TriggerMenuDataItem, TriggerMenu as TriggerMenuBase, TriggerMenuContent, TriggerMenuEmpty, TriggerMenuInput, TriggerMenuItem, TriggerMenuList, TriggerMenuStatus } from "@ui-sdk/react/trigger-menu";
import type { LucideIcon } from "lucide-react";
import { useId } from "react";
import { cn, popupMotion } from "@/lib/cn";
import { Avatar } from "./data";

/** A trigger. `icon` picks what goes before each of its suggestions, like a file's kind. */
export type Trigger = TriggerDefinition & { icon?: (item: { value: string; label: string }) => LucideIcon };

/** A suggestion. Give a person an `avatar` to show it in the list and on their token. */
export type Suggestion = TriggerMenuDataItem & { avatar?: { src?: string; initials?: string } };

/** The list that opens at the caret. */
export function Suggestions({ triggers }: { triggers: Trigger[] }) {
  return (
    <TriggerMenuContent className={cn(popupMotion, "max-h-64 w-56 overflow-y-auto rounded-xl bg-popover p-1 text-foreground shadow-float")}>
      {/* Said only while there is nothing to show yet, so results never move. */}
      <TriggerMenuStatus className="px-2 py-1.5 text-muted-foreground empty:hidden">{(state) => (state.loading && !state.count ? "Searching…" : null)}</TriggerMenuStatus>
      <TriggerMenuEmpty className="px-2 py-1.5 text-muted-foreground empty:hidden">{(state) => (state.empty && !state.loading ? "No matches" : null)}</TriggerMenuEmpty>
      {/* Results about to change are faded. */}
      <TriggerMenuList className="aria-busy:opacity-40">
        {(state) => {
          const icon = triggers.find((trigger) => trigger.char === state.trigger)?.icon;
          return (state.items as Suggestion[]).map((item) => {
            const Icon = icon?.(item);
            return (
            <TriggerMenuItem key={item.value} value={item.value} label={item.label} className="flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2 data-highlighted:bg-border pointer-coarse:h-11">
              {item.avatar && <Avatar size={20} alt={item.label} {...item.avatar} />}
              {Icon && <Icon aria-hidden className="size-4 text-muted-foreground" />}
              {item.label}
            </TriggerMenuItem>
            );
          });
        }}
      </TriggerMenuList>
    </TriggerMenuContent>
  );
}

/**
 * A text box that suggests what to insert after a trigger, like people after "@" and commands after "/".
 * A trigger's `items` can be a list, or a loader that gets the query and an `AbortSignal`.
 */
export function TriggerMenu({ label, placeholder, triggers, defaultValue, className, fill }: { label: string; placeholder?: string; triggers: Trigger[]; defaultValue?: string; className?: string; fill?: boolean }) {
  const id = useId();
  return (
    <div className={cn("flex w-full max-w-96 flex-col gap-1", fill && "max-w-none", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <TriggerMenuBase triggers={triggers}>
        <TriggerMenuInput id={id} placeholder={placeholder} defaultValue={defaultValue} className="min-h-24 w-full resize-none rounded-lg bg-muted px-3 py-2 placeholder:text-muted-foreground focus-visible:bg-card" />
        <Suggestions triggers={triggers} />
      </TriggerMenuBase>
    </div>
  );
}
