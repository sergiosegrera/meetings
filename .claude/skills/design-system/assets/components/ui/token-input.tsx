"use client";

import { TokenInput as TokenInputBase, TokenInputEditor, TokenInputToken, TokenInputTokenRemove, type TokenInputValue } from "@ui-sdk/react/token-input";
import { TriggerMenu } from "@ui-sdk/react/trigger-menu";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Avatar } from "./data";
import { type Suggestion, Suggestions, type Trigger } from "./trigger-menu";

export type { TokenInputValue };

/**
 * Text with people, files and tags in it, each moving and deleting as one piece.
 * The triggers suggest what to insert. `name` submits the text with a form.
 */
export function TokenInput({ label, placeholder, triggers, defaultValue, value, onValueChange, name, className, fill }: {
  label: string;
  placeholder?: string;
  triggers: Trigger[];
  defaultValue?: TokenInputValue;
  value?: TokenInputValue;
  onValueChange?: (value: TokenInputValue) => void;
  name?: string;
  className?: string;
  /** Takes all the width it is given. */
  fill?: boolean;
}) {
  return (
    <div className={cn("flex w-full max-w-96 flex-col gap-1", fill && "max-w-none", className)}>
      <span aria-hidden className="text-sm font-medium">{label}</span>
      <TokenInputBase
        name={name}
        defaultValue={defaultValue}
        value={value}
        onValueChange={(next) => onValueChange?.(next)}
        // Lines are taller than the tokens, so wrapped rows of them keep a gap.
        renderToken={(token) => {
          const avatar = token.data?.avatar as Suggestion["avatar"];
          const Icon = triggers.find((trigger) => (trigger.type ?? "token") === token.type)?.icon?.(token);
          return (
          <TokenInputToken className="mx-px my-0.5 inline-flex h-6 items-center gap-1 rounded-sm bg-tint-blue pr-1 pl-1 align-top data-pending:opacity-40 data-selected:bg-border">
            {avatar && <Avatar size={16} alt="" {...avatar} />}
            {Icon && <Icon aria-hidden className="size-3 text-muted-foreground" />}
            {token.label}
            <TokenInputTokenRemove aria-label={`Remove ${token.label}`} className="touch-target relative grid size-4 cursor-pointer place-items-center rounded-sm text-muted-foreground hover:bg-border hover:text-foreground">
              <X aria-hidden className="size-3" />
            </TokenInputTokenRemove>
          </TokenInputToken>
          );
        }}
      >
        <TokenInputEditor
          aria-label={label}
          aria-placeholder={placeholder}
          className="min-h-24 w-full rounded-lg bg-muted px-3 py-1.5 leading-7 whitespace-pre-wrap focus-visible:bg-card data-empty:before:pointer-events-none data-empty:before:text-muted-foreground data-empty:before:content-[attr(aria-placeholder)]"
        />
        {/* A person's token keeps their avatar. */}
        <TriggerMenu
          triggers={triggers.map((trigger) => ({
            insert: (item: Suggestion) => ({ type: trigger.type ?? "token", value: item.value, label: item.label, data: { avatar: item.avatar } }),
            ...trigger,
          }))}
        >
          <Suggestions triggers={triggers} />
        </TriggerMenu>
      </TokenInputBase>
    </div>
  );
}
