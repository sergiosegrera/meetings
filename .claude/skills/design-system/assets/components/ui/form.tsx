"use client";

import { useAsyncOptions } from "@ui-sdk/react/async-options";
import { Checkbox as CheckboxBase, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Field as FieldBase, FieldDescription, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { Input as InputBase } from "@ui-sdk/react/input";
import { OTPInput, OTPInputGroup, OTPInputSlot } from "@ui-sdk/react/otp-input";
import { Radio, RadioGroup as RadioGroupBase, RadioIndicator } from "@ui-sdk/react/radio";
import { SegmentedControl as SegmentedBase, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { Select as SelectBase, SelectContent, SelectEmpty, SelectInput, SelectItem, SelectList, SelectTrigger, SelectValue } from "@ui-sdk/react/select";
import { Switch as SwitchBase, SwitchThumb } from "@ui-sdk/react/switch";
import { Textarea as TextareaBase } from "@ui-sdk/react/textarea";
import { Check, ChevronDown, CircleAlert, Search, X } from "lucide-react";
import { type ComponentProps, useId, useRef, useState } from "react";
import { blurOnEscape, cn, controlSizes, popupMotion, type ControlSize } from "@/lib/cn";

const control =
  "w-full rounded-lg bg-muted px-3 text-foreground placeholder:text-muted-foreground focus-visible:bg-card disabled:opacity-40 aria-invalid:bg-tint data-invalid:bg-tint";

export function Input({ size = "md", className, onKeyDown, ...props }: Omit<ComponentProps<typeof InputBase>, "size"> & { size?: ControlSize }) {
  return <InputBase className={cn(control, controlSizes[size], "pointer-coarse:h-11", className as string)} onKeyDown={(event) => { onKeyDown?.(event); blurOnEscape(event); }} {...props} />;
}

export function Textarea({ className, onKeyDown, ...props }: ComponentProps<typeof TextareaBase>) {
  return <TextareaBase className={cn(control, "min-h-24 resize-none py-2 text-sm", className as string)} onKeyDown={(event) => { onKeyDown?.(event); blurOnEscape(event); }} {...props} />;
}

/** The line under the control is always reserved, so an error never moves what follows. */
export function Field({ label, help, error, children }: { label: string; help?: string; error?: string; children: React.ReactNode }) {
  return (
    <FieldBase invalid={!!error} className="flex w-full flex-col gap-1">
      <FieldLabel className="text-sm font-medium">{label}</FieldLabel>
      <div className="relative">
        {children}
        {error && <CircleAlert aria-hidden className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-destructive" />}
      </div>
      <div className="h-4 text-xs leading-4">
        {error ? (
          <FieldError match className="text-destructive">
            {error}
          </FieldError>
        ) : (
          <FieldDescription className="text-muted-foreground">{help}</FieldDescription>
        )}
      </div>
    </FieldBase>
  );
}

export function Checkbox({ label, ...props }: ComponentProps<typeof CheckboxBase> & { label: React.ReactNode }) {
  return (
    <label className="touch-target relative inline-flex items-center gap-2 align-middle">
      <CheckboxBase
        className="grid size-4 place-items-center rounded-sm bg-border data-checked:bg-foreground data-checked:text-background data-invalid:bg-tint"
        {...props}
      >
        <CheckboxIndicator>
          <Check className="size-3" strokeWidth={3} />
        </CheckboxIndicator>
      </CheckboxBase>
      {label}
    </label>
  );
}

/** The big round check for something to get done. `label` names it for screen readers. */
export function CheckCircle({ label, ...props }: ComponentProps<typeof CheckboxBase> & { label: string }) {
  return (
    <CheckboxBase
      aria-label={label}
      className="touch-target relative grid size-5 shrink-0 place-items-center rounded-full ring-1 ring-muted-foreground ring-inset data-checked:bg-foreground data-checked:text-background data-checked:ring-0 data-disabled:opacity-40"
      {...props}
    >
      <CheckboxIndicator>
        <Check className="size-3" strokeWidth={3} />
      </CheckboxIndicator>
    </CheckboxBase>
  );
}

export function RadioGroup({ options, label, ...props }: ComponentProps<typeof RadioGroupBase> & { options: string[]; label: string }) {
  return (
    <RadioGroupBase aria-label={label} className="flex gap-4" {...props}>
      {options.map((option) => (
        <label key={option} className="touch-target relative inline-flex items-center gap-2 align-middle">
          <Radio value={option} className="grid size-4 place-items-center rounded-full bg-border data-checked:bg-foreground">
            <RadioIndicator className="size-1.5 rounded-full bg-background" />
          </Radio>
          {option}
        </label>
      ))}
    </RadioGroupBase>
  );
}

export function Switch(props: ComponentProps<typeof SwitchBase>) {
  return (
    <SwitchBase className="touch-target relative flex h-5 w-8 rounded-full bg-border p-0.5 data-checked:bg-foreground" {...props}>
      <SwitchThumb className="size-4 rounded-full bg-thumb transition-transform data-checked:translate-x-3 data-checked:bg-background" />
    </SwitchBase>
  );
}

/** In an open list Tab walks the options, and Shift+Tab walks back, instead of leaving the field. */
function tabThroughOptions(event: React.KeyboardEvent) {
  if (event.key !== "Tab") return;
  event.preventDefault();
  event.stopPropagation();
  // The list already knows how to move its highlight with the arrows.
  event.target.dispatchEvent(new KeyboardEvent("keydown", { key: event.shiftKey ? "ArrowUp" : "ArrowDown", bubbles: true, cancelable: true }));
}

export function Select({
  items,
  label,
  placeholder,
  defaultValue,
  size = "md",
  value,
  onValueChange,
  onClose,
  name,
}: { items: string[]; label: string; placeholder?: string; defaultValue?: string; size?: ControlSize; value?: string; onValueChange?: (value: string) => void; onClose?: () => void; name?: string }) {
  return (
    <SelectBase
      name={name}
      defaultValue={defaultValue}
      // An empty string means nothing is chosen, so the placeholder shows.
      value={value === undefined ? undefined : value || null}
      onValueChange={(next) => onValueChange?.(String(next ?? ""))}
      onOpenChange={(open) => !open && onClose?.()}
    >
      <SelectTrigger aria-label={label} onKeyDown={blurOnEscape} className={cn(control, controlSizes[size], "group flex items-center justify-between gap-2 text-left data-open:bg-border pointer-coarse:h-11")}>
        <SelectValue placeholder={placeholder} />
        {/* The error icon of a `Field` takes this spot. */}
        <ChevronDown aria-hidden className="size-4 text-muted-foreground group-data-invalid:invisible" />
      </SelectTrigger>
      <SelectContent onKeyDownCapture={tabThroughOptions} className={cn(popupMotion, "min-w-(--anchor-width) rounded-xl bg-popover p-1 text-foreground shadow-float")}>
        {items.map((item) => (
          <SelectItem key={item} value={item} className="flex h-8 items-center rounded-lg px-2 data-highlighted:bg-border data-selected:font-medium pointer-coarse:h-11">
            {item}
          </SelectItem>
        ))}
      </SelectContent>
    </SelectBase>
  );
}

/**
 * A select whose choices come from a search. `load` runs once typing pauses, and a newer search cancels the last one.
 * The last results stay, faded, while the next ones load.
 */
export function AsyncSelect({
  load,
  label,
  placeholder,
  searchLabel = "Search",
  size = "md",
  value,
  onValueChange,
  name,
}: { load: (query: string, options: { signal: AbortSignal }) => Promise<string[]>; label: string; placeholder?: string; searchLabel?: string; size?: ControlSize; value?: string; onValueChange?: (value: string) => void; name?: string }) {
  const [query, setQuery] = useState("");
  const results = useAsyncOptions(load, { immediate: true });
  const busy = results.status === "loading";
  return (
    <SelectBase
      name={name}
      items={results.items}
      filter={false}
      status={results.status}
      value={value === undefined ? undefined : value || null}
      onValueChange={(next) => onValueChange?.(String(next ?? ""))}
      query={query}
      onQueryChange={(next) => {
        setQuery(next);
        results.setQuery(next);
      }}
    >
      <SelectTrigger aria-label={label} onKeyDown={blurOnEscape} className={cn(control, controlSizes[size], "flex items-center justify-between gap-2 text-left data-open:bg-border pointer-coarse:h-11")}>
        <SelectValue placeholder={placeholder} />
        <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
      </SelectTrigger>
      <SelectContent onKeyDownCapture={tabThroughOptions} className={cn(popupMotion, "min-w-(--anchor-width) rounded-xl bg-popover p-1 text-foreground shadow-float")}>
        <SelectInput aria-label={searchLabel} placeholder={searchLabel} className={cn(control, controlSizes.md, "mb-1")} />
        <p role="status" className="px-2 py-1.5 text-muted-foreground empty:hidden">
          {results.status === "error" ? "Couldn’t load the list" : busy && !results.items.length ? "Searching…" : ""}
        </p>
        <SelectEmpty className="px-2 py-1.5 text-muted-foreground empty:hidden">{(state) => (state.empty && !state.loading ? "No matches" : null)}</SelectEmpty>
        <SelectList className={cn("max-h-64 overflow-y-auto", busy && "opacity-40")}>
          {(state) =>
            (state.items as string[]).map((item) => (
              <SelectItem key={item} value={item} className="flex h-8 items-center rounded-lg px-2 data-highlighted:bg-border data-selected:font-medium pointer-coarse:h-11">
                {item}
              </SelectItem>
            ))
          }
        </SelectList>
      </SelectContent>
    </SelectBase>
  );
}

export function SegmentedControl({ items, label, size = "md", ...props }: ComponentProps<typeof SegmentedBase> & { items: string[]; label: string; size?: ControlSize }) {
  return (
    <SegmentedBase aria-label={label} className={cn("group relative inline-flex gap-0.5 rounded-lg bg-muted p-0.5", controlSizes[size])} {...props}>
      <SegmentedControlIndicator className="absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-sm bg-border transition-all duration-200 ease-out not-data-visible:hidden data-[activation-direction=none]:transition-none motion-reduce:transition-none" />
      {/* The items grow, so a control stretched to a column's width is filled by them. */}
      {items.map((item) => (
        <SegmentedControlItem key={item} value={item} className="touch-target relative h-full grow rounded-sm px-3 text-muted-foreground hover:text-foreground data-checked:bg-border data-checked:text-foreground group-has-data-visible:data-checked:bg-transparent">
          {item}
        </SegmentedControlItem>
      ))}
    </SegmentedBase>
  );
}

export function SearchField({ label, value: given, onValueChange }: { label: string; value?: string; onValueChange?: (value: string) => void }) {
  const [own, setOwn] = useState("");
  const value = given ?? own;
  const setValue = (next: string) => {
    setOwn(next);
    onValueChange?.(next);
  };
  return (
    <div className="relative w-56">
      <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-2.5 my-auto size-4 text-muted-foreground" />
      <Input aria-label={label} placeholder={label} value={value} onValueChange={setValue} className="px-8" />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => setValue("")} className="touch-target absolute inset-y-0 right-1.5 my-auto grid size-5 place-items-center rounded-sm text-muted-foreground">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function CodeInput({ length = 6, invalid, ...props }: Omit<ComponentProps<typeof OTPInput>, "children" | "maxLength"> & { length?: number; invalid?: boolean }) {
  return (
    <OTPInput {...props} maxLength={length} onKeyDown={blurOnEscape} aria-label="Verification code" aria-invalid={invalid || undefined}>
      <OTPInputGroup className="flex gap-2">
        {Array.from({ length }, (_, index) => (
          <OTPInputSlot
            key={index}
            index={index}
            className={cn("numeric grid h-12 w-11 place-items-center rounded-lg text-xl font-medium data-active:bg-card data-active:outline-2 data-active:outline-offset-2 data-active:outline-accent-blue data-active:outline-solid data-active:empty:after:h-5 data-active:empty:after:w-px data-active:empty:after:animate-caret data-active:empty:after:bg-foreground motion-reduce:after:animate-none", invalid ? "bg-tint text-destructive" : "bg-muted")}
          />
        ))}
      </OTPInputGroup>
    </OTPInput>
  );
}

/** For one short value already on screen. Saves on Enter or blur, Escape cancels, empty restores the default. */
export function InlineEdit({ defaultValue, label, onValueChange }: { defaultValue: string; label: string; onValueChange?: (value: string) => void }) {
  const [saved, setSaved] = useState(defaultValue);
  const cancelled = useRef(false);
  const id = useId();
  return (
    // The label takes taps across 44px while the box stays small. Once focused it gets out of the way of the cursor.
    <label className="touch-target relative flex w-fit max-w-full focus-within:after:hidden">
      <input
        id={id}
        key={saved}
        aria-label={label}
        defaultValue={saved}
        size={Math.max(saved.length, 4)}
        onInput={(event) => {
          // For browsers without field-sizing.
          event.currentTarget.size = Math.max(event.currentTarget.value.length, 4);
        }}
        // On touch, selecting everything brings up handles and a menu, so the cursor is just placed.
        onFocus={(event) => {
          if (!window.matchMedia("(pointer: coarse)").matches) event.currentTarget.select();
        }}
        onBlur={(event) => {
          const next = cancelled.current ? saved : event.currentTarget.value.trim() || defaultValue;
          cancelled.current = false;
          event.currentTarget.value = next;
          setSaved(next);
          if (next !== saved) onValueChange?.(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") cancelled.current = true;
          if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
        }}
        className="field-sizing-content h-7 max-w-full min-w-12 rounded-lg bg-transparent px-2 font-medium hover:bg-muted focus:bg-card pointer-coarse:focus-visible:outline-none"
      />
    </label>
  );
}
