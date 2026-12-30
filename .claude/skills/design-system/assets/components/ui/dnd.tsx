"use client";

import { move } from "@dnd-kit/helpers";
import { DragDropProvider, useDroppable } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { GripVertical } from "lucide-react";
import { type ComponentProps, useRef, useState } from "react";
import { cn } from "@/lib/cn";

type Item = { id: string };

/**
 * One thing that can be dragged to a new place. Put it inside a `DragDropProvider`.
 * With `handle` only the grip drags, so the rest of the row stays free for text and controls. Without it the whole card does.
 * From the keyboard: Space picks up, arrows move, Space drops, Escape puts it back.
 */
export function SortableItem({ id, index, group, handle, label, className, children }: { id: string; index: number; group?: string; handle?: boolean; label: string; className?: string; children: React.ReactNode }) {
  const { ref, handleRef, isDragSource } = useSortable({ id, index, group, type: "item", accept: "item" });
  // While it is carried, dnd kit leaves a copy of it where it would land. It shows as an empty tinted slot.
  return (
    <li ref={ref} className={cn("flex items-center gap-2 rounded-lg bg-muted px-3 py-2", !handle && "cursor-grab", isDragSource && "cursor-grabbing shadow-float", "data-dnd-placeholder:visible! data-dnd-placeholder:bg-tint-blue! data-dnd-placeholder:shadow-none! data-dnd-placeholder:*:invisible", className)}>
      {handle && (
        // A finger on the grip drags. Without this it would scroll the page.
        <button ref={handleRef} type="button" aria-label={`Move ${label}`} className="touch-target relative -ml-1 grid size-5 shrink-0 cursor-grab touch-none place-items-center rounded-sm text-muted-foreground">
          <GripVertical aria-hidden className="size-4" />
        </button>
      )}
      {children}
    </li>
  );
}

/** A list that takes dragged items, even while it has none. `id` is the `group` of the items in it. */
export function DropList({ id, className, ...props }: ComponentProps<"ul"> & { id: string }) {
  const { ref, isDropTarget } = useDroppable({ id, type: "list", accept: "item", collisionPriority: -1 });
  return <ul ref={ref} className={cn("flex min-h-12 flex-col gap-1 rounded-lg", isDropTarget && "bg-hover", className)} {...props} />;
}

/** Keeps the order while dragging, and puts it back if the drag is called off. */
function useOrder<T>(initial: T, onChange?: (next: T) => void) {
  const [value, setValue] = useState(initial);
  const before = useRef(initial);
  const latest = useRef(initial);
  const set = (next: T) => {
    latest.current = next;
    setValue(next);
  };
  return {
    value,
    handlers: {
      onDragStart: () => {
        before.current = latest.current;
      },
      // The move helper takes both a single list and lists by name.
      onDragOver: (event: Parameters<typeof move>[1]) => set(move(latest.current as Parameters<typeof move>[0], event) as T),
      onDragEnd: (event: { canceled: boolean }) => {
        if (event.canceled) set(before.current);
        else onChange?.(latest.current);
      },
    },
  };
}

/** One list to put in order. `onChange` gets the new order once it is dropped. */
export function SortableList<T extends Item>({ items, label, itemLabel, onChange, children, fill }: { items: T[]; label: string; itemLabel: (item: T) => string; onChange?: (items: T[]) => void; children: (item: T) => React.ReactNode; fill?: boolean }) {
  const order = useOrder(items, onChange);
  return (
    <DragDropProvider {...order.handlers}>
      <ul aria-label={label} className={cn("flex w-full max-w-100 flex-col gap-1", fill && "max-w-none")}>
        {order.value.map((item, index) => (
          <SortableItem key={item.id} id={item.id} index={index} label={itemLabel(item)} handle>
            {children(item)}
          </SortableItem>
        ))}
      </ul>
    </DragDropProvider>
  );
}

/** Columns of cards, moved within a column or between them. The keys of `columns` are their titles. */
export function Board<T extends Item>({ columns, itemLabel, onChange, children }: { columns: Record<string, T[]>; itemLabel: (item: T) => string; onChange?: (columns: Record<string, T[]>) => void; children: (item: T) => React.ReactNode }) {
  const order = useOrder(columns, onChange);
  return (
    <DragDropProvider {...order.handlers}>
      <div className="flex w-full gap-3 overflow-x-auto p-1">
        {Object.entries(order.value).map(([name, items]) => (
          <section key={name} aria-label={name} className="flex min-w-48 flex-1 flex-col gap-2 rounded-xl bg-muted p-2">
            <h3 className="flex gap-2 px-2 pt-1 text-xs text-muted-foreground">
              {name}
              <span className="numeric">{items.length}</span>
            </h3>
            <DropList id={name} className="flex-1">
              {items.map((item, index) => (
                <SortableItem key={item.id} id={item.id} index={index} group={name} label={itemLabel(item)} className="bg-sheet">
                  {children(item)}
                </SortableItem>
              ))}
            </DropList>
          </section>
        ))}
      </div>
    </DragDropProvider>
  );
}
