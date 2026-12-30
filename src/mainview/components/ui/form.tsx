"use client";

import { Field as FieldBase, FieldDescription, FieldLabel } from "@ui-sdk/react/field";
import { Input as InputBase } from "@ui-sdk/react/input";
import { type ComponentProps, useRef } from "react";
import { blurOnEscape, cn, controlSizes, type ControlSize } from "@/lib/cn";

const control =
  "w-full rounded-lg bg-muted px-3 text-foreground placeholder:text-muted-foreground focus-visible:bg-card disabled:opacity-40";

export function Input({ size = "md", className, onKeyDown, ...props }: Omit<ComponentProps<typeof InputBase>, "size"> & { size?: ControlSize }) {
  return <InputBase className={cn(control, controlSizes[size], "pointer-coarse:h-11", className as string)} onKeyDown={(event) => { onKeyDown?.(event); blurOnEscape(event); }} {...props} />;
}

/** The line under the control is always reserved, so what follows never moves. */
export function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <FieldBase className="flex w-full flex-col gap-1">
      <FieldLabel className="text-sm font-medium">{label}</FieldLabel>
      {children}
      <div className="h-4 text-xs leading-4">
        <FieldDescription className="text-muted-foreground">{help}</FieldDescription>
      </div>
    </FieldBase>
  );
}

/**
 * Text that turns into a field where it is. Enter or leaving it saves, Escape doesn't.
 * Saving it empty goes back to the default, which the placeholder shows.
 */
export function InlineEdit({ value, label, placeholder, maxLength, onValueChange }: { value: string; label: string; placeholder?: string; maxLength?: number; onValueChange: (value: string) => void }) {
  const cancelled = useRef(false);
  return (
    // The label takes taps across 44px while the box stays small. Once focused it gets out of the way of the cursor.
    <label className="touch-target relative flex w-fit max-w-full focus-within:after:hidden">
      <input
        key={value}
        aria-label={label}
        defaultValue={value}
        placeholder={placeholder}
        maxLength={maxLength}
        size={Math.max(value.length, 4)}
        onInput={(event) => {
          // For browsers without field-sizing.
          event.currentTarget.size = Math.max(event.currentTarget.value.length, 4);
        }}
        // On touch, selecting everything brings up handles and a menu, so the cursor is just placed.
        onFocus={(event) => {
          if (!window.matchMedia("(pointer: coarse)").matches) event.currentTarget.select();
        }}
        onBlur={(event) => {
          const next = cancelled.current ? value : event.currentTarget.value.trim();
          cancelled.current = false;
          event.currentTarget.value = next || value;
          if (next !== value) onValueChange(next);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") cancelled.current = true;
          if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
        }}
        className="field-sizing-content h-7 max-w-full min-w-12 rounded-lg bg-transparent px-2 font-medium hover:text-foreground focus:text-foreground focus-visible:outline-none"
      />
    </label>
  );
}
