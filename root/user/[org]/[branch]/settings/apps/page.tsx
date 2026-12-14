import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2,
  LayoutGrid,
  Loader2,
  Search,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Auth } from "@/auth/session";
import { getRegisteredApps, resolveAppIcon } from "@/lib/appRegistry";
import { useUserBranchWorkspace } from "@/hooks";
import { OrganizationAppModel } from "../../../../../../xansql/main";

type AppTab = "all" | "active" | "available";

const EXTRA_APP_CATALOG: Array<{
  id: string;
  name: string;
  description: string;
  icon: string;
}> = [
  {
    id: "inventory",
    name: "Inventory",
    description: "Track stock levels, warehouses, and low-stock alerts.",
    icon: "Boxes",
  },
  {
    id: "pos",
    name: "Point of Sale",
    description: "Fast counter checkout, receipts, and cash register shifts.",
    icon: "ScanBarcode",
  },
  {
    id: "orders",
    name: "Orders",
    description: "Manage customer sales orders, fulfillment, and returns.",
    icon: "ShoppingBag",
  },
  {
    id: "invoices",
    name: "Invoices",
    description: "Generate GST/VAT invoices, quotes, and payment links.",
    icon: "FileText",
  },
  {
    id: "crm",
    name: "CRM",
    description: "Customer directory, leads, and follow-up pipelines.",
    icon: "Contact",
  },
  {
    id: "customers",
    name: "Customers",
    description: "Customer profiles, loyalty balances, and purchase history.",
    icon: "Users",
  },
  {
    id: "suppliers",
    name: "Suppliers",
    description: "Vendor directory, purchase terms, and payable balances.",
    icon: "Truck",
  },
  {
    id: "purchases",
    name: "Purchases",
    description: "Supplier purchase orders, stock receiving, and bills.",
    icon: "ClipboardList",
  },
  {
    id: "expenses",
    name: "Expenses",
    description: "Track branch operating expenses and categories.",
    icon: "Receipt",
  },
  {
    id: "accounting",
    name: "Accounting",
    description: "General ledger, journals, P&L, and balance sheets.",
    icon: "Landmark",
  },
  {
    id: "hrm",
    name: "HRM & Payroll",
    description: "Staff attendance, shifts, leave, and payroll.",
    icon: "UserCheck",
  },
  {
    id: "bookings",
    name: "Bookings",
    description: "Appointments, reservations, and calendar scheduling.",
    icon: "CalendarClock",
  },
  {
    id: "services",
    name: "Services",
    description: "Service catalog, durations, and assigned specialists.",
    icon: "Briefcase",
  },
  {
    id: "projects",
    name: "Projects",
    description: "Client projects, milestones, tasks, and time tracking.",
    icon: "FolderKanban",
  },
  {
    id: "reports",
    name: "Reports",
    description: "Cross-branch sales, margin, and performance analytics.",
    icon: "BarChart3",
  },
];

const TAB_LABELS: Record<AppTab, string> = {
  all: "All",
  active: "Enabled",
  available: "Available",
};

const APP_STYLES: Record<string, { iconClass: string; glowColor: string }> = {
  products: {
    iconClass: "text-blue-600 dark:text-blue-400",
    glowColor: "rgba(37, 99, 235, 0.16)",
  },
  inventory: {
    iconClass: "text-emerald-600 dark:text-emerald-400",
    glowColor: "rgba(16, 185, 129, 0.16)",
  },
  pos: {
    iconClass: "text-indigo-600 dark:text-indigo-400",
    glowColor: "rgba(99, 102, 241, 0.16)",
  },
  orders: {
    iconClass: "text-orange-600 dark:text-orange-400",
    glowColor: "rgba(249, 115, 22, 0.16)",
  },
  invoices: {
    iconClass: "text-sky-600 dark:text-sky-400",
    glowColor: "rgba(14, 165, 233, 0.16)",
  },
  crm: {
    iconClass: "text-pink-600 dark:text-pink-400",
    glowColor: "rgba(236, 72, 153, 0.16)",
  },
  customers: {
    iconClass: "text-cyan-600 dark:text-cyan-400",
    glowColor: "rgba(6, 182, 212, 0.16)",
  },
  suppliers: {
    iconClass: "text-teal-600 dark:text-teal-400",
    glowColor: "rgba(20, 184, 166, 0.16)",
  },
  purchases: {
    iconClass: "text-amber-600 dark:text-amber-400",
    glowColor: "rgba(245, 158, 11, 0.16)",
  },
  expenses: {
    iconClass: "text-rose-600 dark:text-rose-400",
    glowColor: "rgba(244, 63, 94, 0.16)",
  },
  accounting: {
    iconClass: "text-violet-600 dark:text-violet-400",
    glowColor: "rgba(139, 92, 246, 0.16)",
  },
  hrm: {
    iconClass: "text-fuchsia-600 dark:text-fuchsia-400",
    glowColor: "rgba(217, 70, 239, 0.16)",
  },
  bookings: {
    iconClass: "text-blue-500 dark:text-blue-400",
    glowColor: "rgba(59, 130, 246, 0.16)",
  },
  services: {
    iconClass: "text-purple-600 dark:text-purple-400",
    glowColor: "rgba(147, 51, 234, 0.16)",
  },
  projects: {
    iconClass: "text-lime-600 dark:text-lime-400",
    glowColor: "rgba(132, 204, 22, 0.16)",
  },
  reports: {
    iconClass: "text-emerald-500 dark:text-emerald-400",
    glowColor: "rgba(34, 197, 94, 0.16)",
  },
};

const DEFAULT_APP_STYLE = {
  iconClass: "text-blue-600 dark:text-blue-400",
  glowColor: "rgba(37, 99, 235, 0.16)",
};

export default function OrganizationAppsSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);

  const [apps, setApps] = useState<string[]>(
    workspace?.org.installedApps ?? [],
  );
  const [tab, setTab] = useState<AppTab>("all");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (workspace) {
      setApps(workspace.org.installedApps);
    }
  }, [workspace?.org.id, workspace?.org.installedApps]);

  const catalog = useMemo(() => {
    const byId = new Map<
      string,
      {
        id: string;
        name: string;
        description: string;
        icon: string;
        live: boolean;
      }
    >();

    for (const app of registeredApps) {
      byId.set(app.id, {
        id: app.id,
        name: app.name,
        description: app.description,
        icon: app.icon,
        live: true,
      });
    }

    for (const extra of EXTRA_APP_CATALOG) {
      if (!byId.has(extra.id)) {
        byId.set(extra.id, { ...extra, live: false });
      }
    }

    for (const installed of apps) {
      if (!byId.has(installed)) {
        const label = installed
          .split(/[_-]+/)
          .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
          .join(" ");
        byId.set(installed, {
          id: installed,
          name: label,
          description: "Enabled organization module.",
          icon: "Layers",
          live: false,
        });
      }
    }

    const needle = query.trim().toLowerCase();
    return Array.from(byId.values()).filter((item) => {
      const isEnabled = apps.includes(item.id);
      if (tab === "active" && !isEnabled) return false;
      if (tab === "available" && isEnabled) return false;
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle)
      );
    });
  }, [registeredApps, apps, tab, query]);

  if (!workspace) return null;
  const { org, reloadWorkspace } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can manage installed apps.
        </AlertDescription>
      </Alert>
    );
  }

  const toggleApp = (appId: string) => {
    setSavedMsg(null);
    setApps((prev) =>
      prev.includes(appId) ? prev.filter((x) => x !== appId) : [...prev, appId],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const existingRows = await OrganizationAppModel.find({
        where: { organization: org.id },
      });
      const existingSet = new Set(existingRows.map((r) => r.app));
      const nextSet = new Set(apps);

      for (const row of existingRows) {
        if (!nextSet.has(row.app)) {
          await OrganizationAppModel.delete({ where: { id: row.id } });
        }
      }
      for (const appId of nextSet) {
        if (!existingSet.has(appId)) {
          await OrganizationAppModel.create({
            data: {
              organization: org.id,
              app: appId,
              installedBy: user.id,
            },
          });
        }
      }

      await reloadWorkspace();
      setSavedMsg("Installed apps updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update apps");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Apps</h2>
          <p className="text-sm text-muted-foreground">
            Enable or disable business modules in the workspace dock for{" "}
            {org.name}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary">{apps.length} enabled</Badge>
          <Button type="submit" size="sm" disabled={saving}>
            {saving && (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            )}
            Save Changes
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as AppTab)}>
          <TabsList variant="line">
            {(Object.entries(TAB_LABELS) as Array<[AppTab, string]>).map(
              ([key, label]) => (
                <TabsTrigger key={key} value={key} className="px-3">
                  {label}
                </TabsTrigger>
              ),
            )}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search apps..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {catalog.length === 0 ? (
        <Empty className="border bg-card py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LayoutGrid />
            </EmptyMedia>
            <EmptyTitle>No matching apps</EmptyTitle>
            <EmptyDescription>
              No workspace modules matched your current filter.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTab("all");
                setQuery("");
              }}
            >
              Reset filters
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.map((item) => {
            const Icon = resolveAppIcon(item.icon);
            const enabled = apps.includes(item.id);
            const style = APP_STYLES[item.id] ?? DEFAULT_APP_STYLE;

            return (
              <Card
                key={item.id}
                size="sm"
                className="flex flex-col justify-between shadow-none"
                style={{
                  backgroundImage: `radial-gradient(100% 85% at 100% 0%, ${style.glowColor} 0%, transparent 65%)`,
                }}
              >
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <CardTitle className="text-base">{item.name}</CardTitle>
                    <CardDescription className="line-clamp-3">
                      {item.description}
                    </CardDescription>
                  </div>
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center ${style.iconClass}`}
                  >
                    <Icon weight="fill" className="size-9" />
                  </div>
                </CardHeader>

                <CardFooter className="justify-between border-t">
                  <span className="text-xs text-muted-foreground">
                    {enabled ? "Active in dock" : "Disabled"}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => toggleApp(item.id)}
                  >
                    {enabled ? "Enabled" : "Enable"}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </form>
  );
}
