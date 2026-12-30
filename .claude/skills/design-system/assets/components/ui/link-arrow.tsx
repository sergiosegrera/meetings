import { ArrowRight } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** A link whose arrow slides in on hover and keyboard focus. Its space is always kept, so nothing moves. */
export function LinkArrow({ as: Tag = "a", children, className, ...props }: Omit<ComponentProps<"a">, "children"> & {
  children: string;
  /** A router's link to render instead of `a`, such as Link from next/link. */
  as?: React.ElementType;
}) {
  // The last word and the arrow wrap together, so the arrow is never alone on a line.
  const cut = children.lastIndexOf(" ") + 1;
  return (
    <Tag data-sound-hover className={cn("group/arrow rounded-lg", className)} {...props}>
      {children.slice(0, cut)}
      <span className="whitespace-nowrap">
        {children.slice(cut)}
        <ArrowRight
          aria-hidden
          className="ml-1 inline-block size-4 -translate-x-1 align-text-bottom opacity-0 transition-all duration-200 ease-out group-hover/arrow:translate-x-0 group-hover/arrow:opacity-100 group-focus-visible/arrow:translate-x-0 group-focus-visible/arrow:opacity-100 motion-reduce:translate-x-0 motion-reduce:transition-none"
        />
      </span>
    </Tag>
  );
}
