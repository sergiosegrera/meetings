export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

/** Heights every control shares: 28, 32 (the default) and 36. */
export const controlSizes = { sm: "h-7 text-xs", md: "h-8 text-sm", lg: "h-9 text-sm" };
export type ControlSize = keyof typeof controlSizes;

/** Menus, popovers, tooltips and dialogs grow out of where they open from, and shrink back. */
export const popupMotion =
  "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-out data-starting-style:scale-96 data-starting-style:opacity-0 data-ending-style:scale-96 data-ending-style:opacity-0 motion-reduce:transition-none";

/** Escape leaves a field. Where something is open or has already used the key, that comes first. */
export function blurOnEscape(event: React.KeyboardEvent<HTMLElement>) {
  const field = event.currentTarget;
  if (event.key === "Escape" && !event.defaultPrevented && !event.nativeEvent.isComposing && field.getAttribute("aria-expanded") !== "true") field.blur();
}
