import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2,
  Loader2,
  Search,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Switch } from "@/components/ui/switch";
import { Auth } from "@/auth/session";
import { getRegisteredApps, resolveAppIcon } from "@/lib/appRegistry";
import { useUserBranchWorkspace } from "@/hooks";
import { OrganizationAppModel } from "../../../../../../xansql/main";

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

export default function OrganizationAppsSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);

  const [apps, setApps] = useState<string[]>(
    workspace?.org.installedApps ?? [],
  );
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
      { id: string; name: string; description: string; icon: string; live: boolean }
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
    const list = Array.from(byId.values());
    if (!needle) return list;
    return list.filter(
      (item) =>
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle),
    );
  }, [registeredApps, apps, query]);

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
        <InputGroup className="w-full bg-card sm:max-w-xs">
          <InputGroupAddon align="inline-start">
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Filter apps..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </InputGroup>

        <Button type="submit" disabled={saving}>
          {saving && (
            <Loader2 data-icon="inline-start" className="animate-spin" />
          )}
          Save Changes ({apps.length})
        </Button>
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

      <div className="grid gap-3 sm:grid-cols-2">
        {catalog.map((item) => {
          const Icon = resolveAppIcon(item.icon);
          const enabled = apps.includes(item.id);

          return (
            <Card key={item.id} className="shadow-none">
              <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted text-foreground">
                    <Icon weight="fill" className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="flex items-center gap-2">
                      <span className="truncate">{item.name}</span>
                      {!item.live && <Badge variant="outline">Module</Badge>}
                    </CardTitle>
                    <CardDescription className="mt-1 line-clamp-2">
                      {item.description}
                    </CardDescription>
                  </div>
                </div>
                <Switch
                  checked={enabled}
                  onCheckedChange={() => toggleApp(item.id)}
                  aria-label={`Toggle ${item.name}`}
                />
              </CardHeader>
              <CardContent className="pt-0 text-xs text-muted-foreground">
                {enabled ? "Active in workspace dock" : "Disabled"}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </form>
  );
}
