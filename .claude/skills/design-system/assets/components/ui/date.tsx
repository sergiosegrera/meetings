"use client";

import { blurOnEscape, cn } from "@/lib/cn";
import type { ComponentProps } from "react";
import { DateInput as DateInputBase, DateInputSegment } from "@ui-sdk/react/date-input";
import {
  Calendar as CalendarBase,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from "@ui-sdk/react/calendar";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonClass } from "./button";

export function Calendar({ range }: { range?: boolean }) {
  return (
    <CalendarBase
      {...(range ? { mode: "range" as const, defaultValue: ["2026-12-01", "2026-12-28"] as [string, string] } : { defaultValue: "2026-12-28" })}
      today="2026-12-28"
      className="numeric grid w-64 pointer-coarse:w-76 grid-cols-[28px_1fr_28px] items-center gap-y-2 rounded-xl bg-popover p-3 shadow-float"
    >
      <CalendarPrevious className={buttonClass("ghost", "icon-sm")}>
        <ChevronLeft className="size-4" />
      </CalendarPrevious>
      <CalendarHeading className="text-center font-medium" />
      <CalendarNext className={buttonClass("ghost", "icon-sm")}>
        <ChevronRight className="size-4" />
      </CalendarNext>
      <CalendarGrid className="col-span-3 w-full border-collapse text-center text-xs">
        <CalendarWeekdays>{(index) => <CalendarWeekday index={index} className="h-7 font-normal text-muted-foreground" />}</CalendarWeekdays>
        <CalendarWeeks>
          {(cell) => (
            <CalendarDay
              value={cell.date}
              className="size-8 pointer-coarse:size-10 rounded-lg hover:bg-hover data-outside:invisible data-range-middle:rounded-none data-range-middle:bg-border data-range-middle:text-foreground data-selected:not-data-range-middle:bg-foreground data-selected:not-data-range-middle:text-background"
            />
          )}
        </CalendarWeeks>
      </CalendarGrid>
    </CalendarBase>
  );
}

/**
 * A date typed one part at a time, in the order the reader's language writes it.
 * It is only as wide as the date; give it `w-full` in a column of fields.
 * The value is an ISO date like "2026-11-02", and `null` until every part is filled.
 */
export function DateInput({ label, className, ...props }: Omit<ComponentProps<typeof DateInputBase>, "children"> & { label: string }) {
  return (
    <DateInputBase aria-label={label} className={cn("flex h-8 items-center rounded-lg bg-muted px-3 focus-within:bg-card data-disabled:opacity-40 data-invalid:bg-tint pointer-coarse:h-11", (className as string | undefined) ?? "w-fit")} {...props}>
      {({ segments }) =>
        segments.map((segment) =>
          // Space alone sets the parts apart, in place of the language's slashes or dots.
          !segment.editable ? (
            <DateInputSegment key={segment.key} segment={segment} className="w-2">{" "}</DateInputSegment>
          ) : (
          <DateInputSegment
            key={segment.key}
            segment={segment}
            onKeyDown={blurOnEscape}
            className="numeric rounded-sm text-center caret-transparent outline-none data-empty:text-muted-foreground data-[type=day]:w-6 data-[type=month]:w-7 data-[type=year]:w-10 focus:bg-border"
          />
          ),
        )
      }
    </DateInputBase>
  );
}
