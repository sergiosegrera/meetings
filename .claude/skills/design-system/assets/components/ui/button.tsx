"use client";

import { Button as Base } from "@ui-sdk/react/button";
import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = {
  primary: "bg-foreground text-background",
  secondary: "bg-card text-foreground data-open:bg-border",
  ghost: "text-foreground hover:bg-hover data-open:bg-hover",
  destructive: "bg-tint text-destructive",
  link: "text-foreground underline underline-offset-4",
  brand: "bg-brand text-on-brand",
};

export const buttonSizes = {
  xs: "h-6 px-2 text-xs",
  sm: "h-7 px-2 text-xs",
  md: "h-8 px-3 text-sm",
  lg: "h-9 px-3 text-sm",
  icon: "size-8 justify-center",
  "icon-sm": "size-7 justify-center",
};

export type ButtonProps = ComponentProps<typeof Base> & {
  variant?: keyof typeof buttonVariants;
  size?: keyof typeof buttonSizes;
  loading?: boolean;
  icon?: React.ReactNode;
  /** Pads both sides the same. By default the icon side has less, which looks balanced. */
  even?: boolean;
  /** Keeps the label on the left and the icon at the far right of a wider button. */
  edge?: boolean;
  /** The keys that do the same thing. */
  shortcut?: string;
};

// With an icon or a shortcut, the sides and the gap change. Heights and text sizes don't.
const textSizes = { xs: "h-6 text-xs", sm: "h-7 text-xs", md: "h-8 text-sm", lg: "h-9 text-sm", icon: "h-8 text-sm", "icon-sm": "h-7 text-sm" };
const spacing = ({ even, edge, shortcut }: { even?: boolean; edge?: boolean; shortcut?: string }) =>
  edge ? "w-36 justify-between gap-2 px-3" : shortcut ? "justify-center gap-2 pl-3 pr-2" : even ? "justify-center gap-2 px-3" : "justify-center gap-1 pl-2 pr-3";

const base = "touch-target relative inline-flex shrink-0 items-center rounded-lg font-medium disabled:opacity-40 aria-disabled:opacity-40 data-pending:opacity-100";

export const buttonClass = (variant: keyof typeof buttonVariants = "primary", size: keyof typeof buttonSizes = "md") =>
  cn(base, "justify-center gap-1.5", buttonVariants[variant], buttonSizes[size]);

/** A click handler that returns a Promise keeps the button pending. The width never changes. */
export function Button({ variant = "primary", size = "md", loading, icon, even, edge, shortcut, className, children, ...props }: ButtonProps) {
  const solid = variant === "primary" || variant === "brand";
  const adorned = !size.startsWith("icon") && (icon || shortcut);
  return (
    <Base
      className={cn("group", adorned ? cn(base, buttonVariants[variant], textSizes[size], spacing({ even, edge, shortcut })) : buttonClass(variant, size), className as string)}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      {...props}
    >
      <span className="contents group-data-loading:invisible group-data-pending:invisible">
        {!edge && icon}
        {children as React.ReactNode}
        {edge && icon}
        {shortcut && <kbd className={cn("numeric rounded-sm px-1 font-sans text-xs leading-5", solid ? "bg-muted-foreground text-background" : "bg-muted text-muted-foreground")}>{shortcut}</kbd>}
      </span>
      <LoaderCircle
        aria-hidden
        className="invisible absolute inset-0 m-auto size-4 animate-spin group-data-loading:visible group-data-pending:visible"
      />
    </Base>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="numeric rounded-sm bg-card px-1 font-sans text-xs leading-5 text-muted-foreground">{children}</kbd>;
}
