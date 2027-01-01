import { useCallback, useMemo, useState } from "react";
import type { SortingState } from "@tanstack/react-table";
import {
  useUrlFilters,
  type UrlFilterValues,
} from "./useUrlFilters";

export interface UseDataTableOptions<T extends UrlFilterValues> {
  /** Key used for tabs. Defaults to `"tab"`. */
  tabKey?: keyof T & string;
  /** Key used for search input (debounced in URL). Defaults to `"q"`. */
  searchKey?: keyof T & string;
  /** Key used for current page number. Defaults to `"page"`. */
  pageKey?: keyof T & string;
  /** Key used for page size number. Defaults to `"pageSize"`. */
  pageSizeKey?: keyof T & string;
  /** Debounce delay in ms for `searchKey` URL sync. Defaults to `250`. */
  debounceMs?: number;
  /** Extra keys whose URL sync should be debounced. */
  debounceKeys?: readonly (keyof T)[];
  /** Default page size if `pageSizeKey` is not in `defaults`. Defaults to `15`. */
  defaultPageSize?: number;
  /** Optional initial sorting state. */
  initialSorting?: SortingState;
  /** Use `history.pushState` instead of `replaceState`. Defaults to `false`. */
  push?: boolean;
}

export interface DataTableController<
  T extends UrlFilterValues = UrlFilterValues,
> {
  filters: T;
  setFilter: <K extends keyof T>(key: K, value: T[K]) => void;
  setFilters: (patch: Partial<T>) => void;
  reset: (keys?: readonly (keyof T)[]) => void;
  hasActiveFilters: boolean;
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  search: string;
  setSearch: (value: string) => void;
  tabKey: string;
  searchKey: string;
  pageKey: string;
  pageSizeKey: string;
  sorting: SortingState;
  setSorting: (sorting: SortingState) => void;
}

/**
 * Unified URL-synced state controller for `<DataTable table={table} ... />`.
 *
 * Wraps `useUrlFilters` so tabs, search, filters, `page`, and `pageSize`
 * survive full page reloads with zero flicker. Changing any filter or search
 * automatically resets `page` back to `1`.
 */
export function useDataTable<T extends UrlFilterValues>(
  defaults: T,
  options?: UseDataTableOptions<T>,
): DataTableController<T> {
  const tabKey = options?.tabKey ?? ("tab" as keyof T & string);
  const searchKey = options?.searchKey ?? ("q" as keyof T & string);
  const pageKey = options?.pageKey ?? ("page" as keyof T & string);
  const pageSizeKey = options?.pageSizeKey ?? ("pageSize" as keyof T & string);
  const defaultPageSize = options?.defaultPageSize ?? 15;

  const debounceKeys = useMemo(() => {
    const set = new Set<keyof T>(options?.debounceKeys ?? []);
    if (searchKey in defaults) {
      set.add(searchKey);
    }
    return Array.from(set);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey, (options?.debounceKeys ?? []).join(",")]);

  const { filters, setFilter: rawSetFilter, setFilters: rawSetFilters, resetFilters } =
    useUrlFilters(defaults, {
      debounceKeys,
      debounceMs: options?.debounceMs ?? 250,
      push: options?.push ?? false,
    });

  const [sorting, setSorting] = useState<SortingState>(
    options?.initialSorting ?? [],
  );

  const hasPageKey = pageKey in defaults;
  const hasPageSizeKey = pageSizeKey in defaults;

  const setFilters = useCallback(
    (patch: Partial<T>) => {
      const touchesFilter = Object.keys(patch).some(
        (k) => k !== pageKey && k !== pageSizeKey,
      );
      if (hasPageKey && touchesFilter && !(pageKey in patch)) {
        rawSetFilters({ ...patch, [pageKey]: 1 } as unknown as Partial<T>);
        return;
      }
      rawSetFilters(patch);
    },
    [rawSetFilters, hasPageKey, pageKey, pageSizeKey],
  );

  const setFilter = useCallback(
    <K extends keyof T>(key: K, value: T[K]) => {
      setFilters({ [key]: value } as unknown as Partial<T>);
    },
    [setFilters],
  );

  const page = hasPageKey ? Math.max(1, Number(filters[pageKey] ?? 1)) : 1;
  const pageSize = hasPageSizeKey
    ? Math.max(1, Number(filters[pageSizeKey] ?? defaultPageSize))
    : defaultPageSize;

  const setPage = useCallback(
    (nextPage: number) => {
      if (!hasPageKey) return;
      rawSetFilter(pageKey, Math.max(1, nextPage) as T[typeof pageKey]);
    },
    [hasPageKey, pageKey, rawSetFilter],
  );

  const setPageSize = useCallback(
    (nextSize: number) => {
      if (!hasPageSizeKey) return;
      const safe = Math.max(1, nextSize);
      if (hasPageKey) {
        rawSetFilters({
          [pageSizeKey]: safe,
          [pageKey]: 1,
        } as unknown as Partial<T>);
      } else {
        rawSetFilter(pageSizeKey, safe as T[typeof pageSizeKey]);
      }
    },
    [hasPageSizeKey, hasPageKey, pageSizeKey, pageKey, rawSetFilter, rawSetFilters],
  );

  const search =
    searchKey in filters ? String(filters[searchKey] ?? "") : "";
  const setSearch = useCallback(
    (value: string) => {
      if (!(searchKey in defaults)) return;
      setFilter(searchKey, value as T[typeof searchKey]);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searchKey, setFilter],
  );

  const hasActiveFilters = useMemo(() => {
    for (const key of Object.keys(defaults) as (keyof T)[]) {
      if (key === pageKey || key === pageSizeKey) continue;
      if (filters[key] !== defaults[key]) return true;
    }
    return false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, pageKey, pageSizeKey]);

  const reset = useCallback(
    (keys?: readonly (keyof T)[]) => {
      resetFilters(keys);
    },
    [resetFilters],
  );

  return {
    filters,
    setFilter,
    setFilters,
    reset,
    hasActiveFilters,
    page,
    pageSize,
    setPage,
    setPageSize,
    search,
    setSearch,
    tabKey,
    searchKey,
    pageKey,
    pageSizeKey,
    sorting,
    setSorting,
  } as DataTableController<T>;
}
