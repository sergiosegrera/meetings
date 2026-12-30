"use client";

import { columnFilteringFeature, createColumnHelper, createFilteredRowModel, createSortedRowModel, filterFn_includesString, globalFilteringFeature, rowSelectionFeature, rowSortingFeature, sortFns, tableFeatures, useTable, type ColumnDef, type RowData } from "@tanstack/react-table";
import { Menu, MenuCheckboxItem, MenuContent, MenuItemIndicator, MenuSub, MenuSubContent, MenuSubTrigger, MenuTrigger } from "@ui-sdk/react/menu";
import { ArrowDown, ArrowUp, Check, ChevronRight, ListFilter, Search } from "lucide-react";
import { cn, popupMotion } from "@/lib/cn";
import { buttonClass } from "./button";
import { FilterChip } from "./filter-chip";
import { Checkbox, Input } from "./form";

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns,
});

const popup = cn("w-44 rounded-xl bg-popover p-1 text-foreground shadow-float", popupMotion);
const item = "flex h-8 items-center gap-2 rounded-lg px-2 data-highlighted:bg-border pointer-coarse:h-11";

/** A column to filter by, named by its id. Its choices are the values found in the rows. */
export type Filter = { id: string; label: string; icon?: (value: string) => React.ReactNode };

// The value type differs from column to column, so a list of them can't name one.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Column<Row extends RowData> = ColumnDef<typeof features, Row, any>;

/** TanStack's column helper, set up with the table's features. */
export const columnHelper = <Row extends RowData>() => createColumnHelper<typeof features, Row>();

/**
 * Rows have no fill. Only the header does. Columns with a value sort from their header.
 * Keep `data` and `columns` stable (module scope, state or a memo).
 * Give `rowName` to make rows selectable: it names each checkbox for screen readers.
 * `search` names a search field over every column. `filters` adds a filter menu, and a chip for each filter in use.
 */
export function DataTable<Row extends RowData>({
  data,
  columns,
  getRowId,
  rowName,
  search,
  filters,
  fill,
}: {
  data: Row[];
  columns: Column<Row>[];
  getRowId?: (row: Row) => string;
  rowName?: (row: Row) => string;
  search?: string;
  filters?: Filter[];
  /** Takes all the width it is given. */
  fill?: boolean;
}) {
  // A filtered column holds the list of values to keep.
  const table = useTable({
    features,
    data,
    columns,
    getRowId,
    globalFilterFn: "includesString",
    defaultColumn: { filterFn: (row, id, keep: string[]) => keep.includes(String(row.getValue(id))) },
  });
  const chosen = (id: string) => (table.getColumn(id)?.getFilterValue() as string[] | undefined) ?? [];
  const choose = (id: string, values: string[]) => table.getColumn(id)?.setFilterValue(values.length ? values : undefined);
  const query = String(table.state.globalFilter ?? "");
  const active = filters?.filter(({ id }) => chosen(id).length) ?? [];
  const rows = table.getRowModel().rows;

  const grid = (
    <table className="w-full text-left">
      <thead className="text-xs text-muted-foreground">
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id} className="[&>th]:h-8 [&>th]:bg-muted [&>th]:px-2 [&>th]:font-normal [&>th:first-child]:rounded-l-lg [&>th:last-child]:rounded-r-lg [&_label]:flex">
            {rowName && (
              <th className="w-8">
                <Checkbox label={<span className="sr-only">Select all</span>} checked={table.getIsAllRowsSelected()} onCheckedChange={(on) => table.toggleAllRowsSelected(on === true)} />
              </th>
            )}
            {group.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              const Arrow = sorted === "desc" ? ArrowDown : ArrowUp;
              return (
                <th key={header.id} colSpan={header.colSpan} aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}>
                  {header.isPlaceholder ? null : header.column.getCanSort() ? (
                    <button type="button" onClick={header.column.getToggleSortingHandler()} className="touch-target relative inline-flex items-center gap-1">
                      <table.FlexRender header={header} />
                      {/* Always there, so sorting never moves the columns. */}
                      <Arrow aria-hidden className={cn("size-3", !sorted && "invisible")} />
                    </button>
                  ) : (
                    <table.FlexRender header={header} />
                  )}
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="[&>td]:h-8 [&>td]:px-2 pointer-coarse:[&>td]:h-11 [&_label]:flex">
            {rowName && (
              <td>
                <Checkbox label={<span className="sr-only">Select {rowName(row.original)}</span>} checked={row.getIsSelected()} onCheckedChange={(on) => row.toggleSelected(on === true)} />
              </td>
            )}
            {row.getAllCells().map((cell) => (
              <td key={cell.id}>
                <table.FlexRender cell={cell} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className={cn("flex w-full max-w-160 flex-col gap-2", fill && "max-w-none")}>
      {(search || filters) && (
        <div className="flex flex-wrap items-center gap-2">
          {filters && (
            <Menu>
              <MenuTrigger className={buttonClass("secondary", "sm")}>
                <ListFilter aria-hidden className="size-3.5" />
                Filter
              </MenuTrigger>
              <MenuContent className={popup}>
                {filters.map((filter) => (
                  <MenuSub key={filter.id}>
                    <MenuSubTrigger className={cn(item, "justify-between")}>
                      {filter.label}
                      <ChevronRight aria-hidden className="size-3.5 text-muted-foreground" />
                    </MenuSubTrigger>
                    <MenuSubContent className={popup}>
                      {[...new Set(table.getCoreRowModel().rows.map((row) => String(row.getValue(filter.id))))].sort().map((value) => (
                        <MenuCheckboxItem
                          key={value}
                          value={`${filter.id}:${value}`}
                          checked={chosen(filter.id).includes(value)}
                          onCheckedChange={(on) => choose(filter.id, on === true ? [...chosen(filter.id), value] : chosen(filter.id).filter((other) => other !== value))}
                          className={item}
                        >
                          {filter.icon?.(value)}
                          <span className="flex-1">{value}</span>
                          <MenuItemIndicator keepMounted className="data-unchecked:invisible">
                            <Check aria-hidden className="size-3.5" />
                          </MenuItemIndicator>
                        </MenuCheckboxItem>
                      ))}
                    </MenuSubContent>
                  </MenuSub>
                ))}
              </MenuContent>
            </Menu>
          )}
          {active.map(({ id, label }) => (
            <FilterChip key={id} label={label} values={chosen(id)} onRemove={() => choose(id, [])} />
          ))}
          {active.length > 0 && (
            <button type="button" onClick={() => table.resetColumnFilters(true)} className={buttonClass("ghost", "sm")}>
              Clear
            </button>
          )}
          {search && (
            <div className="relative ml-auto w-48 max-sm:w-full">
              <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-2 my-auto size-3.5 text-muted-foreground" />
              <Input size="sm" aria-label={search} placeholder={search} value={query} onValueChange={(value) => table.setGlobalFilter(value)} className="w-full pl-7" />
            </div>
          )}
        </div>
      )}
      {grid}
      {!rows.length && <p role="status" className="py-6 text-center text-muted-foreground">Nothing matches</p>}
    </div>
  );
}
