"use client";

import { Accordion as AccordionBase, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from "@ui-sdk/react/accordion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/** Sections under headings, one open at a time, or any number with `multiple`. */
export function Accordion({ items, multiple, defaultOpen, className, fill }: { items: { title: string; children: React.ReactNode }[]; multiple?: boolean; defaultOpen?: string[]; className?: string; fill?: boolean }) {
  return (
    <AccordionBase multiple={multiple} defaultValue={defaultOpen} className={cn("flex w-full max-w-120 flex-col gap-1", fill && "max-w-none", className)}>
      {items.map((item) => (
        <AccordionItem key={item.title} value={item.title} className="rounded-lg bg-muted">
          <AccordionHeader>
            <AccordionTrigger className="group flex min-h-8 w-full items-center justify-between gap-4 rounded-lg px-3 py-1.5 text-left font-medium pointer-coarse:min-h-11">
              {item.title}
              <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-data-open:rotate-180 motion-reduce:transition-none" />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel className="h-(--accordion-panel-height) overflow-hidden transition-all duration-200 ease-out data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none">
            <div className="px-3 pb-3 text-xs leading-5 text-muted-foreground">{item.children}</div>
          </AccordionPanel>
        </AccordionItem>
      ))}
    </AccordionBase>
  );
}
