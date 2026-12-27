import { useState, type ReactNode } from "react";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Keyboard,
  LayoutGrid,
  Printer,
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
            onClick={() => {
              setInStockOnly(false);
              if (isDrawer) closeDrawer();
            }}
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
            onClick={() => {
              setInStockOnly(true);
              if (isDrawer) closeDrawer();
            }}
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
        {
          label: "Printer",
          title: "Thermal Printer",
          description: "Connect USB / Bluetooth ESC/POS thermal printer",
          href: `${baseHref}/printer`,
          icon: Printer,
          exact: true,
        },
        {
          label: "Shortcuts",
          title: "Keyboard Shortcuts",
          description: "View & toggle POS counter keyboard shortcuts",
          href: `${baseHref}/shortcuts`,
          icon: Keyboard,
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
