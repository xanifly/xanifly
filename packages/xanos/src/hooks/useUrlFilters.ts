import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { searchParams as xanixSearchParams } from "xanix";

export type UrlFilterPrimitive = string | number | boolean;
export type UrlFilterValues = Record<string, UrlFilterPrimitive>;

export interface UseUrlFiltersOptions<T extends UrlFilterValues> {
  /** Keys whose URL sync should be debounced (e.g. `["q"]` for search inputs). */
  debounceKeys?: readonly (keyof T)[];
  /** Debounce delay in milliseconds for `debounceKeys`. Defaults to `250`. */
  debounceMs?: number;
  /** Use `history.pushState` instead of `replaceState`. Defaults to `false`. */
  push?: boolean;
}

function getXanixDataUrl(): URL | null {
  if (typeof window === "undefined") return null;
  const raw = (window as unknown as { __XANIX_DATA__?: { path?: string } })
    .__XANIX_DATA__?.path;
  if (!raw || typeof raw !== "string") return null;
  try {
    return new URL(raw, window.location.origin);
  } catch {
    return null;
  }
}

function getInitialParam(key: string): string | null {
  if (typeof window !== "undefined") {
    // During xanix navigation, render() executes before history.pushState(),
    // so __XANIX_DATA__.path already holds the target URL while location does not.
    const dataUrl = getXanixDataUrl();
    if (dataUrl && dataUrl.pathname !== window.location.pathname) {
      return dataUrl.searchParams.get(key);
    }
    return new URLSearchParams(window.location.search).get(key);
  }
  try {
    return xanixSearchParams().get(key);
  } catch {
    return null;
  }
}

function parseValue<V extends UrlFilterPrimitive>(
  raw: string | null,
  fallback: V,
): V {
  if (raw === null) return fallback;
  if (typeof fallback === "number") {
    const n = Number(raw);
    return (Number.isFinite(n) ? n : fallback) as V;
  }
  if (typeof fallback === "boolean") {
    if (raw === "true" || raw === "1") return true as V;
    if (raw === "false" || raw === "0") return false as V;
    return fallback;
  }
  return raw as V;
}

function readFiltersFromUrl<T extends UrlFilterValues>(defaults: T): T {
  const next = { ...defaults };
  for (const key of Object.keys(defaults) as (keyof T)[]) {
    next[key] = parseValue(getInitialParam(String(key)), defaults[key]);
  }
  return next;
}

function writeFiltersToUrl<T extends UrlFilterValues>(
  defaults: T,
  values: T,
  keysToSync: readonly (keyof T)[],
  push: boolean,
) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  for (const key of keysToSync) {
    const k = String(key);
    const val = values[key];
    const def = defaults[key];
    if (val === def || val === "" || val === undefined || val === null) {
      params.delete(k);
    } else {
      params.set(k, String(val));
    }
  }
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl === currentUrl) return;
  if (push) {
    window.history.pushState(window.history.state, "", nextUrl);
  } else {
    window.history.replaceState(window.history.state, "", nextUrl);
  }
}

const URL_CHANGE_EVENT = "xanos:urlchange";
const HISTORY_PATCHED_FLAG = "__xanosHistoryPatched__";

function ensureHistoryPatched() {
  if (typeof window === "undefined") return;
  const win = window as unknown as Record<string, boolean>;
  if (win[HISTORY_PATCHED_FLAG]) return;
  win[HISTORY_PATCHED_FLAG] = true;

  const notify = () => {
    window.dispatchEvent(new Event(URL_CHANGE_EVENT));
  };

  const origPushState = window.history.pushState.bind(window.history);
  window.history.pushState = (state, unused, url) => {
    let nextUrl = url;
    // xanix calls history.pushState(null, "", ctx.pathname), which strips query params.
    // Restore the query string from window.__XANIX_DATA__.path when they share the pathname.
    if (typeof url === "string") {
      try {
        const target = new URL(url, window.location.origin);
        if (!target.search) {
          const dataUrl = getXanixDataUrl();
          if (
            dataUrl &&
            dataUrl.search &&
            dataUrl.pathname === target.pathname
          ) {
            nextUrl = `${target.pathname}${dataUrl.search}${target.hash}`;
          }
        }
      } catch {}
    }
    origPushState(state, unused, nextUrl);
    notify();
  };

  const origReplaceState = window.history.replaceState.bind(window.history);
  window.history.replaceState = (...args) => {
    origReplaceState(...args);
    notify();
  };
}

function shallowEqualFilters<T extends UrlFilterValues>(a: T, b: T): boolean {
  const keys = Object.keys(a) as (keyof T)[];
  for (const key of keys) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

/**
 * Syncs filter, search, tab, and pagination state with URL query parameters.
 *
 * - Reads initial values from `window.location.search` (or `xanix` `searchParams()` on SSR)
 *   so filters survive full page reloads and shareable links.
 * - Updates React state immediately and syncs the URL via `history.replaceState`
 *   with zero route reload or flicker.
 * - Omits parameters whose value equals their default to keep URLs clean.
 * - Supports debouncing search keys and stays synced with browser Back/Forward (`popstate`)
 *   and SPA navigations (`pushState` / `replaceState`).
 */
export function useUrlFilters<T extends UrlFilterValues>(
  defaults: T,
  options?: UseUrlFiltersOptions<T>,
) {
  const defaultsRef = useRef<T>(defaults);
  const push = options?.push ?? false;
  const debounceMs = options?.debounceMs ?? 250;
  const debounceKeySet = useMemo(
    () => new Set<string>((options?.debounceKeys ?? []).map(String)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [(options?.debounceKeys ?? []).join(",")],
  );

  const [filters, setFiltersState] = useState<T>(() =>
    readFiltersFromUrl(defaultsRef.current),
  );

  const filtersRef = useRef<T>(filters);
  filtersRef.current = filters;

  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    ensureHistoryPatched();
    const syncFromUrl = () => {
      const next = readFiltersFromUrl(defaultsRef.current);
      if (shallowEqualFilters(filtersRef.current, next)) return;
      for (const t of timersRef.current.values()) clearTimeout(t);
      timersRef.current.clear();
      filtersRef.current = next;
      setFiltersState(next);
    };
    // xanix calls history.pushState AFTER render(), so sync immediately on mount
    // and again on xanix:navigation:end to catch URL query params on navigation.
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener(URL_CHANGE_EVENT, syncFromUrl);
    window.addEventListener("xanix:navigation:end", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener(URL_CHANGE_EVENT, syncFromUrl);
      window.removeEventListener("xanix:navigation:end", syncFromUrl);
    };
  }, []);

  const setFilters = useCallback(
    (patch: Partial<T>) => {
      const next = { ...filtersRef.current, ...patch };
      filtersRef.current = next;
      setFiltersState(next);

      const keys = Object.keys(patch) as (keyof T)[];
      const immediateKeys: (keyof T)[] = [];
      for (const key of keys) {
        const k = String(key);
        const existingTimer = timersRef.current.get(k);
        if (existingTimer) {
          clearTimeout(existingTimer);
          timersRef.current.delete(k);
        }
        if (debounceKeySet.has(k) && debounceMs > 0) {
          const timer = setTimeout(() => {
            timersRef.current.delete(k);
            writeFiltersToUrl(defaultsRef.current, filtersRef.current, [key], push);
          }, debounceMs);
          timersRef.current.set(k, timer);
        } else {
          immediateKeys.push(key);
        }
      }
      if (immediateKeys.length > 0) {
        writeFiltersToUrl(defaultsRef.current, next, immediateKeys, push);
      }
    },
    [debounceKeySet, debounceMs, push],
  );

  const setFilter = useCallback(
    <K extends keyof T>(key: K, value: T[K]) => {
      setFilters({ [key]: value } as unknown as Partial<T>);
    },
    [setFilters],
  );

  const resetFilters = useCallback(
    (keys?: readonly (keyof T)[]) => {
      const targetKeys =
        keys ?? (Object.keys(defaultsRef.current) as (keyof T)[]);
      const patch: Partial<T> = {};
      for (const key of targetKeys) {
        const existingTimer = timersRef.current.get(String(key));
        if (existingTimer) {
          clearTimeout(existingTimer);
          timersRef.current.delete(String(key));
        }
        patch[key] = defaultsRef.current[key];
      }
      const next = { ...filtersRef.current, ...patch };
      filtersRef.current = next;
      setFiltersState(next);
      writeFiltersToUrl(defaultsRef.current, next, targetKeys, push);
    },
    [push],
  );

  const hasActiveFilters = useMemo(() => {
    for (const key of Object.keys(defaultsRef.current) as (keyof T)[]) {
      if (filters[key] !== defaultsRef.current[key]) return true;
    }
    return false;
  }, [filters]);

  return {
    filters,
    setFilter,
    setFilters,
    resetFilters,
    hasActiveFilters,
  };
}
