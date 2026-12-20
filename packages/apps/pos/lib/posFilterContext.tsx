import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

export type PosSidebarCategory = {
  id: number;
  name: string;
  image?: string | null;
  count: number;
};

export type PosCatalogMeta = {
  categories: PosSidebarCategory[];
  totalCount: number;
  inStockCount: number;
};

type PosFilterContextValue = {
  categoryFilter: string;
  setCategoryFilter: (id: string) => void;
  inStockOnly: boolean;
  setInStockOnly: (val: boolean | ((prev: boolean) => boolean)) => void;
  meta: PosCatalogMeta;
  setMeta: (meta: PosCatalogMeta) => void;
};

const EMPTY_META: PosCatalogMeta = {
  categories: [],
  totalCount: 0,
  inStockCount: 0,
};

const PosFilterContext = createContext<PosFilterContextValue | null>(null);

export function PosFilterProvider({ children }: { children: ReactNode }) {
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [meta, setMetaState] = useState<PosCatalogMeta>(EMPTY_META);

  const setMeta = useCallback((next: PosCatalogMeta) => {
    setMetaState(next);
  }, []);

  return (
    <PosFilterContext.Provider
      value={{
        categoryFilter,
        setCategoryFilter,
        inStockOnly,
        setInStockOnly,
        meta,
        setMeta,
      }}
    >
      {children}
    </PosFilterContext.Provider>
  );
}

export function usePosFilters() {
  const ctx = useContext(PosFilterContext);
  if (!ctx) {
    throw new Error("usePosFilters must be used inside PosFilterProvider");
  }
  return ctx;
}
