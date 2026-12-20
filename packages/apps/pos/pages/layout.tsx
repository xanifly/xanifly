import { useState, type ReactNode } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Receipt,
  ScanBarcode,
  Search,
  Tag,
} from "lucide-react";
import { pathname } from "xanix";
import { cn } from "cn";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Input,
  SectionSidebarLayout,
  type SectionSidebarGroup,
} from "xanos/ui";
import { PosFilterProvider, usePosFilters } from "../lib/posFilterContext";

function PosSidebarFilters({
  closeDrawer,
  isDrawer,
}: {
  closeDrawer: () => void;
  isDrawer: boolean;
}) {
  const {
    categoryFilter,
    setCategoryFilter,
    inStockOnly,
    setInStockOnly,
    meta,
  } = usePosFilters();
  const [catQuery, setCatQuery] = useState("");

  const q = catQuery.trim().toLowerCase();
  const filteredCategories = q
    ? meta.categories.filter((c) => c.name.toLowerCase().includes(q))
    : meta.categories;

  const selectCategory = (id: string) => {
    setCategoryFilter(id);
    if (isDrawer) closeDrawer();
  };

  return (
    <>
      <div className="h-px bg-border/60" />

      {/* Quick Filters */}
      <div className="flex flex-col gap-1.5">
        <div className="px-3 pb-0.5 text-xs font-medium text-muted-foreground/75">
          Filter
        </div>
        <div className="grid grid-cols-2 gap-1 px-1">
          <button
            type="button"
            onClick={() => setInStockOnly(false)}
            className={cn(
              "flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors",
              !inStockOnly
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            All
            <span className="font-mono text-[10px] opacity-70">
              {meta.totalCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setInStockOnly(true)}
            className={cn(
              "flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors",
              inStockOnly
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <CheckCircle2 className="size-3 shrink-0" />
            Stock
          </button>
        </div>
      </div>

      {/* Categories List */}
      {meta.categories.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-3 pb-0.5">
            <span className="text-xs font-medium text-muted-foreground/75">
              Categories
            </span>
            <span className="font-mono text-[10px] text-muted-foreground/60">
              {meta.categories.length}
            </span>
          </div>

          {meta.categories.length > 8 && (
            <div className="relative px-1 pb-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
              <Input
                value={catQuery}
                onChange={(e) => setCatQuery(e.target.value)}
                placeholder="Find category..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          )}

          <nav className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => selectCategory("all")}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition-colors",
                categoryFilter === "all"
                  ? "bg-secondary font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-lg border transition-colors",
                  categoryFilter === "all"
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-transparent bg-muted text-muted-foreground",
                )}
              >
                <LayoutGrid className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1 truncate">All Categories</span>
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 font-mono text-[10px]",
                  categoryFilter === "all"
                    ? "bg-background/80 text-foreground"
                    : "bg-muted/70 text-muted-foreground",
                )}
              >
                {meta.totalCount}
              </span>
            </button>

            {filteredCategories.map((c) => {
              const active = categoryFilter === String(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectCategory(String(c.id))}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition-colors",
                    active
                      ? "bg-secondary font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border transition-colors",
                      active
                        ? "border-primary/35 bg-primary/10 text-primary"
                        : "border-border/50 bg-muted/60 text-muted-foreground",
                    )}
                  >
                    {c.image ? (
                      <img
                        src={c.image}
                        alt={c.name}
                        className="size-full object-cover"
                      />
                    ) : (
                      <Tag className="size-3.5 opacity-75" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-mono text-[10px]",
                      active
                        ? "bg-background/80 text-foreground"
                        : "bg-muted/70 text-muted-foreground",
                    )}
                  >
                    {c.count}
                  </span>
                </button>
              );
            })}

            {filteredCategories.length === 0 && (
              <p className="px-3 py-2 text-xs text-muted-foreground/70">
                No matching categories
              </p>
            )}
          </nav>
        </div>
      )}
    </>
  );
}

function PosLayoutInner({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/pos`;
  const isRegisterRoute = currentPath.is(baseHref, { exact: true });

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Point of Sale",
      items: [
        {
          label: "Register",
          title: "POS Register",
          description: "Barcode checkout & instant receipts",
          href: baseHref,
          icon: ScanBarcode,
          exact: true,
        },
        {
          label: "POS Sales",
          title: "POS Sales",
          description: "Orders placed from POS counter",
          href: `${baseHref}/sales`,
          icon: Receipt,
          exact: false,
        },
        {
          label: "Shifts",
          title: "Register Shifts",
          description: "Open/close cash drawer & reconciliation",
          href: `${baseHref}/shifts`,
          icon: Clock,
          exact: false,
        },
        {
          label: "Reports",
          title: "POS Reports",
          description: "Counter sales, payment, cashier & shift reports",
          href: `${baseHref}/reports`,
          icon: BarChart3,
          exact: true,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Point of Sale"
      drawerDescription="Counter checkout & shifts"
      defaultTitle="POS Register"
      disableScroll={isRegisterRoute}
      sidebarExtra={
        isRegisterRoute
          ? ({ closeDrawer, isDrawer }) => (
              <PosSidebarFilters
                closeDrawer={closeDrawer}
                isDrawer={isDrawer}
              />
            )
          : undefined
      }
    >
      {children}
    </SectionSidebarLayout>
  );
}

export default function PosLayout({ children }: { children: ReactNode }) {
  return (
    <PosFilterProvider>
      <PosLayoutInner>{children}</PosLayoutInner>
    </PosFilterProvider>
  );
}
