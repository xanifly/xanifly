"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type OnChangeFn,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { cn } from "cn";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Columns3,
  Filter,
  Search,
  X,
} from "lucide-react";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "./empty";
import { Input } from "./input";
import { Label } from "./label";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "./sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import { Skeleton } from "./skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./table";
import { Tabs, TabsList, TabsTrigger } from "./tabs";
import type { DataTableController } from "../../hooks/useDataTable";

export type {
  ColumnDef,
  RowSelectionState,
  SortingState,
  VisibilityState,
} from "@tanstack/react-table";

export type DataTableColumnMeta = {
  label?: string;
  headerClassName?: string;
  cellClassName?: string;
  skeleton?: () => React.ReactNode;
};

export type DataTablePaginationConfig = {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions?: readonly number[];
};

export type DataTableTabItem = {
  value: string;
  label: string;
  count?: number;
};

export type DataTableTabsConfig = {
  value?: string;
  onChange?: (value: string) => void;
  items: readonly DataTableTabItem[];
  /** Tabs beyond this count fold cleanly into a Select dropdown. Default: 5 */
  maxVisible?: number;
  moreLabel?: string;
};

export type DataTableSearchConfig = {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
};

export type DataTableFilterOption = {
  value: string;
  label: string;
};

export type DataTableFilterConfig = {
  key?: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  options: readonly DataTableFilterOption[];
  className?: string;
};

export type DataTableEmptyConfig = {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
};

function getColumnLabel<TData, TValue>(col: Column<TData, TValue>): string {
  const meta = col.columnDef.meta as DataTableColumnMeta | undefined;
  if (meta?.label) return meta.label;
  if (typeof col.columnDef.header === "string") return col.columnDef.header;
  return col.id;
}

function getVisiblePages(current: number, total: number): (number | "dots")[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | "dots")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push("dots");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("dots");
  pages.push(total);
  return pages;
}

export function DataTablePagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 15, 25, 50],
}: DataTablePaginationConfig) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);
  const visiblePages = getVisiblePages(safePage, totalPages);

  return (
    <div className="flex flex-col justify-between gap-2.5 border-t px-3.5 py-2.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-4">
      <div className="flex items-center justify-between gap-3 sm:justify-start">
        <span>
          Showing{" "}
          <span className="font-medium text-foreground">
            {startItem}–{endItem}
          </span>{" "}
          of <span className="font-medium text-foreground">{totalItems}</span>
        </span>

        <div className="flex items-center gap-1.5">
          <span className="hidden sm:inline">Rows</span>
          <Select
            value={String(pageSize)}
            onValueChange={(val) => {
              const num = Number(val);
              if (Number.isFinite(num) && num > 0) onPageSizeChange(num);
            }}
          >
            <SelectTrigger className="h-7 w-[68px] text-xs">
              <SelectValue>{pageSize}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {pageSizeOptions.map((opt) => (
                <SelectItem key={opt} value={String(opt)}>
                  {opt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft />
          </Button>

          {visiblePages.map((p, idx) =>
            p === "dots" ? (
              <span key={`dots-${idx}`} className="px-1.5">
                …
              </span>
            ) : (
              <Button
                key={p}
                type="button"
                variant={p === safePage ? "secondary" : "ghost"}
                size="icon-xs"
                onClick={() => onPageChange(p)}
                className={
                  p === safePage
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground"
                }
              >
                {p}
              </Button>
            ),
          )}

          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="Next page"
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  );
}

export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: {
  column: Column<TData, TValue>;
  title: string;
  className?: string;
}) {
  if (!column.getCanSort()) {
    return <span className={className}>{title}</span>;
  }

  const sorted = column.getIsSorted();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn("-ml-2.5 h-7 gap-1 px-2 text-xs font-medium", className)}
      onClick={() => column.toggleSorting(sorted === "asc")}
    >
      <span>{title}</span>
      {sorted === "asc" ? (
        <ArrowUp data-icon="inline-end" />
      ) : sorted === "desc" ? (
        <ArrowDown data-icon="inline-end" />
      ) : (
        <ChevronsUpDown
          data-icon="inline-end"
          className="text-muted-foreground/60"
        />
      )}
    </Button>
  );
}

export function DataTable<TData, TValue = unknown>({
  table: controller,
  columns,
  data,
  getRowId,
  isLoading = false,
  skeletonRows,
  emptyState,
  empty,
  onRowClick,
  pagination: paginationProp,
  totalItems,
  pageSizeOptions,
  sorting: controlledSorting,
  onSortingChange,
  manualSorting,
  enableRowSelection = false,
  enableColumnVisibility = false,
  initialColumnVisibility,
  tabs: tabsProp,
  search: searchProp,
  filters: filtersProp,
  hasActiveFilters: hasActiveFiltersProp,
  onResetFilters: onResetFiltersProp,
  toolbar,
  renderBulkActions,
  className,
}: {
  table?: DataTableController<any>;
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  getRowId?: (row: TData, index: number) => string;
  isLoading?: boolean;
  skeletonRows?: number;
  emptyState?: React.ReactNode;
  empty?: DataTableEmptyConfig;
  onRowClick?: (row: TData) => void;
  pagination?: DataTablePaginationConfig;
  totalItems?: number;
  pageSizeOptions?: readonly number[];
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  manualSorting?: boolean;
  enableRowSelection?: boolean;
  enableColumnVisibility?: boolean;
  initialColumnVisibility?: VisibilityState;
  tabs?: DataTableTabsConfig;
  search?: DataTableSearchConfig;
  filters?: readonly DataTableFilterConfig[];
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  toolbar?: React.ReactNode;
  renderBulkActions?: (
    selectedRows: TData[],
    clearSelection: () => void,
  ) => React.ReactNode;
  className?: string;
}) {
  const pagination: DataTablePaginationConfig | undefined =
    paginationProp ??
    (controller && totalItems !== undefined
      ? {
          page: controller.page,
          pageSize: controller.pageSize,
          totalItems,
          onPageChange: controller.setPage,
          onPageSizeChange: controller.setPageSize,
          pageSizeOptions,
        }
      : undefined);

  const tabs = tabsProp
    ? {
        ...tabsProp,
        value:
          tabsProp.value ??
          (controller ? String(controller.filters[controller.tabKey] ?? "") : ""),
        onChange:
          tabsProp.onChange ??
          ((v: string) => {
            controller?.setFilter(controller.tabKey, v);
          }),
      }
    : undefined;

  const search = searchProp
    ? {
        ...searchProp,
        value: searchProp.value ?? (controller ? controller.search : ""),
        onChange:
          searchProp.onChange ??
          ((v: string) => {
            controller?.setSearch(v);
          }),
      }
    : undefined;

  const filters = filtersProp?.map((f) => ({
    ...f,
    value:
      f.value ??
      (controller && f.key ? String(controller.filters[f.key] ?? "") : ""),
    onChange:
      f.onChange ??
      ((v: string) => {
        if (controller && f.key) controller.setFilter(f.key, v);
      }),
  }));

  const hasActiveFilters =
    hasActiveFiltersProp ?? controller?.hasActiveFilters ?? false;
  const onResetFilters =
    onResetFiltersProp ??
    (controller ? () => controller.reset() : undefined);

  const [internalSorting, setInternalSorting] = React.useState<SortingState>(
    [],
  );
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(initialColumnVisibility ?? {});
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [filtersSheetOpen, setFiltersSheetOpen] = React.useState(false);

  const effectiveSkeletonRows =
    skeletonRows ??
    (pagination ? Math.min(Math.max(pagination.pageSize, 8), 12) : 10);
  const activeSorting =
    controlledSorting ?? controller?.sorting ?? internalSorting;
  const resolvedOnSortingChange = onSortingChange ?? controller?.setSorting;
  const isManualSorting = manualSorting ?? Boolean(onSortingChange);

  const handleSortingChange: OnChangeFn<SortingState> = (updater) => {
    const next =
      typeof updater === "function" ? updater(activeSorting) : updater;
    if (resolvedOnSortingChange) {
      resolvedOnSortingChange(next);
    } else {
      setInternalSorting(next);
    }
  };

  // Clear row selection when moving across pages so off-page rows are never acted upon silently.
  React.useEffect(() => {
    setRowSelection({});
  }, [pagination?.page, pagination?.pageSize]);

  const tableColumns = React.useMemo<ColumnDef<TData, TValue>[]>(() => {
    if (!enableRowSelection) return columns;

    const selectColumn: ColumnDef<TData, TValue> = {
      id: "_select",
      enableSorting: false,
      enableHiding: false,
      meta: {
        headerClassName: "w-10",
        cellClassName: "w-10",
      } satisfies DataTableColumnMeta,
      header: ({ table }) => (
        <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            indeterminate={
              table.getIsSomePageRowsSelected() &&
              !table.getIsAllPageRowsSelected()
            }
            onCheckedChange={(checked) =>
              table.toggleAllPageRowsSelected(Boolean(checked))
            }
            aria-label="Select all rows on page"
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={row.getIsSelected()}
            disabled={!row.getCanSelect()}
            onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
            aria-label="Select row"
          />
        </div>
      ),
    };

    return [selectColumn, ...columns];
  }, [columns, enableRowSelection]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    getRowId,
    manualPagination: Boolean(pagination),
    manualSorting: isManualSorting,
    pageCount: pagination
      ? Math.max(1, Math.ceil(pagination.totalItems / pagination.pageSize))
      : undefined,
    state: {
      sorting: activeSorting,
      columnVisibility,
      rowSelection,
    },
    onSortingChange: handleSortingChange,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    ...(isManualSorting ? {} : { getSortedRowModel: getSortedRowModel() }),
  });

  const selectedRows = React.useMemo(
    () => table.getSelectedRowModel().rows.map((r) => r.original),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rowSelection, data],
  );

  const clearSelection = React.useCallback(() => {
    setRowSelection({});
  }, []);

  const hideableColumns = table
    .getAllColumns()
    .filter((col) => col.getCanHide());

  const hasDeclarativeToolbar = Boolean(
    tabs || search || (filters && filters.length > 0),
  );
  const resolvedEmptyState =
    emptyState ??
    (empty ? (
      <Empty className="border bg-card py-12">
        <EmptyHeader>
          {empty.icon && (
            <EmptyMedia variant="icon">
              <empty.icon />
            </EmptyMedia>
          )}
          <EmptyTitle>{empty.title}</EmptyTitle>
          {empty.description && (
            <EmptyDescription>{empty.description}</EmptyDescription>
          )}
        </EmptyHeader>
        {empty.action}
      </Empty>
    ) : undefined);

  const renderColumnVisibilityButton = () => {
    if (!enableColumnVisibility || hideableColumns.length === 0) return null;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label="Toggle columns"
              title="Toggle columns"
              className="h-8 shrink-0 gap-1.5 px-2.5"
            />
          }
        >
          <Columns3 className="size-3.5" />
          <span className="hidden sm:inline">Columns</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {hideableColumns.map((col) => {
              const label = getColumnLabel(col);
              return (
                <DropdownMenuCheckboxItem
                  key={col.id}
                  checked={col.getIsVisible()}
                  onCheckedChange={(checked) =>
                    col.toggleVisibility(Boolean(checked))
                  }
                >
                  <span className="capitalize">{label}</span>
                </DropdownMenuCheckboxItem>
              );
            })}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const renderDeclarativeToolbar = () => {
    if (!hasDeclarativeToolbar) return null;
    const maxVisible = tabs?.maxVisible ?? 5;
    const primaryTabs = tabs ? tabs.items.slice(0, maxVisible) : [];
    const overflowTabs = tabs ? tabs.items.slice(maxVisible) : [];
    const activeOverflow = overflowTabs.find((t) => t.value === tabs?.value);
    const activeTabValue =
      tabs && primaryTabs.some((t) => t.value === tabs.value)
        ? tabs.value
        : "";

    return (
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {tabs && (
          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={activeTabValue}
              onValueChange={(v) => {
                if (v) tabs.onChange(String(v));
              }}
            >
              <TabsList variant="line">
                {primaryTabs.map((item) => (
                  <TabsTrigger
                    key={item.value}
                    value={item.value}
                    className="px-3"
                  >
                    {item.count !== undefined
                      ? `${item.label} (${item.count})`
                      : item.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            {overflowTabs.length > 0 && (
              <Select
                value={activeOverflow ? activeOverflow.value : ""}
                onValueChange={(v) => {
                  if (v) tabs.onChange(String(v));
                }}
              >
                <SelectTrigger size="sm" className="w-32 bg-card">
                  <SelectValue>
                    {activeOverflow
                      ? activeOverflow.label
                      : (tabs.moreLabel ?? "More")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {overflowTabs.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        <div className="flex flex-nowrap items-center gap-2 lg:ml-auto">
          {filters && filters.length > 0 && (
            <div className="hidden items-center gap-2 2xl:flex">
              {filters.map((filter, idx) => {
                const currentOpt = filter.options.find(
                  (o) => o.value === filter.value,
                );
                return (
                  <Select
                    key={filter.key ?? idx}
                    value={filter.value}
                    onValueChange={(v) => {
                      if (v !== null && v !== undefined) {
                        filter.onChange(String(v));
                      }
                    }}
                  >
                    <SelectTrigger
                      size="sm"
                      className={cn("w-36 bg-card", filter.className)}
                    >
                      <SelectValue>
                        {currentOpt?.label ?? filter.placeholder ?? "Filter"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {filter.options.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                );
              })}
            </div>
          )}

          {search && (
            <div
              className={cn(
                "relative min-w-0 flex-1 sm:w-60 sm:flex-none",
                search.className,
              )}
            >
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search.value}
                onChange={(e) => search.onChange(e.target.value)}
                placeholder={search.placeholder ?? "Search..."}
                className="h-8 bg-card pl-8 pr-7 text-sm"
              />
              {search.value && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => search.onChange("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          )}

          {filters && filters.length > 0 && (() => {
            const activeFilterCount = filters.filter(
              (f) => f.value && f.value !== "all",
            ).length;
            return (
              <>
                  <Button
                  type="button"
                  size="sm"
                  variant={activeFilterCount > 0 ? "secondary" : "outline"}
                  aria-label="Open filters"
                  onClick={() => setFiltersSheetOpen(true)}
                  className="relative h-8 shrink-0 gap-1.5 px-2.5 2xl:hidden"
                >
                  <Filter className="size-3.5" />
                  <span className="hidden sm:inline">Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>

                <Sheet
                  open={filtersSheetOpen}
                  onOpenChange={setFiltersSheetOpen}
                >
                  <SheetContent side="right" className="w-full sm:max-w-xs">
                    <SheetHeader>
                      <SheetTitle>Filters</SheetTitle>
                    </SheetHeader>
                    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-2">
                      {filters.map((filter, idx) => {
                        const currentOpt = filter.options.find(
                          (o) => o.value === filter.value,
                        );
                        return (
                          <div
                            key={filter.key ?? idx}
                            className="flex flex-col gap-1.5"
                          >
                            <Label className="text-xs text-muted-foreground">
                              {filter.placeholder ?? "Filter"}
                            </Label>
                            <Select
                              value={filter.value}
                              onValueChange={(v) => {
                                if (v !== null && v !== undefined) {
                                  filter.onChange(String(v));
                                }
                              }}
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue>
                                  {currentOpt?.label ??
                                    filter.placeholder ??
                                    "Filter"}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {filter.options.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        );
                      })}
                    </div>
                    <SheetFooter className="flex-row items-center justify-between gap-2 border-t pt-4">
                      {onResetFilters ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!hasActiveFilters}
                          onClick={() => {
                            onResetFilters();
                            setFiltersSheetOpen(false);
                          }}
                        >
                          Reset
                        </Button>
                      ) : (
                        <span />
                      )}
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setFiltersSheetOpen(false)}
                      >
                        Done
                      </Button>
                    </SheetFooter>
                  </SheetContent>
                </Sheet>
              </>
            );
          })()}

          {onResetFilters && hasActiveFilters && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="hidden h-8 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground 2xl:inline-flex"
              onClick={onResetFilters}
            >
              <X className="size-3.5" />
              Reset
            </Button>
          )}

          {renderColumnVisibilityButton()}
        </div>
      </div>
    );
  };

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      {(toolbar ||
        hasDeclarativeToolbar ||
        (enableColumnVisibility && hideableColumns.length > 0)) &&
        (toolbar ? (
          <div className="flex flex-wrap items-end justify-between gap-2.5">
            <div className="min-w-0 flex-1">{toolbar}</div>
            {renderColumnVisibilityButton()}
          </div>
        ) : hasDeclarativeToolbar ? (
          renderDeclarativeToolbar()
        ) : (
          <div className="flex justify-end">
            {renderColumnVisibilityButton()}
          </div>
        ))}

      {enableRowSelection && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-primary/25 bg-card px-3.5 py-2.5 shadow-xs sm:px-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-primary/10 px-1.5 font-mono text-xs font-semibold text-primary tabular-nums">
              {selectedRows.length}
            </span>
            <span className="text-sm font-medium text-foreground">
              {selectedRows.length === 1 ? "item selected" : "items selected"}
            </span>
            <span className="h-4 w-px bg-border" aria-hidden="true" />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearSelection}
              className="gap-1.5 px-2.5 text-muted-foreground hover:text-foreground"
            >
              <X data-icon="inline-start" />
              Clear
            </Button>
          </div>

          {renderBulkActions && (
            <div className="flex flex-wrap items-center gap-2">
              {renderBulkActions(selectedRows, clearSelection)}
            </div>
          )}
        </div>
      )}

      {!isLoading && data.length === 0 ? (
        (resolvedEmptyState ?? (
          <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
            No records found.
          </div>
        ))
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table className="[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4">
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const meta = header.column.columnDef.meta as
                      DataTableColumnMeta | undefined;
                    return (
                      <TableHead
                        key={header.id}
                        className={meta?.headerClassName}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({ length: effectiveSkeletonRows }, (_, rowIdx) => {
                    const visibleCols = table.getVisibleLeafColumns();
                    return (
                      <TableRow key={`skeleton-${rowIdx}`}>
                        {visibleCols.map((col, colIdx) => {
                          const meta = col.columnDef.meta as
                            DataTableColumnMeta | undefined;
                          return (
                            <TableCell
                              key={col.id}
                              className={meta?.cellClassName}
                            >
                              {col.id === "_select" ? (
                                <Skeleton className="size-4 rounded-[5px]" />
                              ) : col.id === "actions" ? (
                                <Skeleton className="ml-auto size-8 rounded-md" />
                              ) : meta?.skeleton ? (
                                meta.skeleton()
                              ) : (
                                <Skeleton
                                  className={cn(
                                    "h-4 w-full",
                                    colIdx <= 1
                                      ? "max-w-[200px]"
                                      : "max-w-[120px]",
                                  )}
                                />
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })
                : table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() ? "selected" : undefined}
                      className={onRowClick ? "cursor-pointer" : undefined}
                      onClick={
                        onRowClick ? () => onRowClick(row.original) : undefined
                      }
                    >
                      {row.getVisibleCells().map((cell) => {
                        const meta = cell.column.columnDef.meta as
                          DataTableColumnMeta | undefined;
                        return (
                          <TableCell
                            key={cell.id}
                            className={meta?.cellClassName}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
            </TableBody>
          </Table>

          {!isLoading && pagination && <DataTablePagination {...pagination} />}
        </div>
      )}
    </div>
  );
}
