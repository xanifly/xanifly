import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Settings,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { BUSINESS_TYPES } from "@/config/businessApps";
import { getRegisteredApps } from "@/lib/appRegistry";
import { updateOrganization, type WorkspaceOrg } from "@/lib/workspace";

export function OwnerSettings({
  userId,
  org,
  onSaved,
}: {
  userId: number;
  org: WorkspaceOrg;
  onSaved?: () => void | Promise<void>;
}) {
  const registeredApps = useMemo(() => getRegisteredApps("organization"), []);
  const [name, setName] = useState(org.name);
  const [email, setEmail] = useState(org.email ?? "");
  const [phone, setPhone] = useState(org.phone ?? "");
  const [address, setAddress] = useState(org.address ?? "");
  const [currency, setCurrency] = useState(org.currency || "USD");
  const [timezone, setTimezone] = useState(org.timezone || "UTC");
  const [apps, setApps] = useState<string[]>(org.installedApps);
  const [showMoreApps, setShowMoreApps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(org.name);
    setEmail(org.email ?? "");
    setPhone(org.phone ?? "");
    setAddress(org.address ?? "");
    setCurrency(org.currency || "USD");
    setTimezone(org.timezone || "UTC");
    setApps(org.installedApps);
  }, [org.id, org.name, org.email, org.phone, org.address, org.currency, org.timezone, org.installedApps]);

  const allAppIds = useMemo(() => {
    const dynamic = registeredApps.map((a) => a.id);
    return Array.from(
      new Set([
        ...apps,
        ...dynamic,
        "products",
        "inventory",
        "pos",
        "orders",
        "services",
        "bookings",
        "projects",
        "crm",
        "customers",
        "suppliers",
        "purchases",
        "invoices",
        "expenses",
        "accounting",
        "hrm",
        "reports",
      ]),
    );
  }, [apps, registeredApps]);

  const labelMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of registeredApps) m.set(a.id, a.name);
    return m;
  }, [registeredApps]);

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
      await updateOrganization(userId, {
        organizationId: org.id,
        name,
        email,
        phone,
        address,
        currency,
        timezone,
        apps,
      });
      if (onSaved) {
        await onSaved();
      }
      setSavedMsg("Organization settings updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const typeInfo =
    BUSINESS_TYPES[org.businessType as keyof typeof BUSINESS_TYPES];

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">
            Organization Settings
          </h2>
          <p className="text-xs text-muted-foreground">
            Customize profile, regional defaults, and installed apps for{" "}
            <span className="font-medium text-foreground">{org.name}</span>.
          </p>
        </div>
        <Badge variant="secondary">{typeInfo?.label ?? org.businessType}</Badge>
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

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-muted-foreground" />
              General Information
            </CardTitle>
            <CardDescription>
              Business identity and contact details.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-name">Organization name</Label>
              <Input
                id="settings-org-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="settings-org-email">Business email</Label>
                <Input
                  id="settings-org-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hello@business.com"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="settings-org-phone">Business phone</Label>
                <Input
                  id="settings-org-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+8801..."
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-address">Address</Label>
              <Input
                id="settings-org-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, City, Country"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Currency</Label>
                <Select
                  value={currency}
                  onValueChange={(v) => v && setCurrency(v)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="shadow-none">
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="BDT">BDT</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                    <SelectItem value="INR">INR</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="settings-org-tz">Timezone</Label>
                <Input
                  id="settings-org-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="size-4 text-muted-foreground" />
              Installed Apps
            </CardTitle>
            <CardDescription>
              Enable or remove apps shown in the dock.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(showMoreApps ? allAppIds : apps).map((appId) => {
                const checked = apps.includes(appId);
                const label =
                  labelMap.get(appId) ??
                  appId
                    .split(/[_-]+/)
                    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
                    .join(" ");
                return (
                  <label
                    key={appId}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-background px-2.5 py-1.5 text-xs"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleApp(appId)}
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>

            <Separator />

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-between text-xs text-muted-foreground"
              onClick={() => setShowMoreApps((v) => !v)}
            >
              <span>
                {showMoreApps ? "Show installed only" : "See more apps"}
              </span>
              {showMoreApps ? (
                <ChevronUp className="size-4" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </Button>
          </CardContent>
          <CardFooter className="justify-end border-t py-3">
            <Button type="submit" disabled={saving} className="gap-2">
              {saving && <Loader2 className="size-4 animate-spin" />}
              Save Changes
            </Button>
          </CardFooter>
        </Card>
      </div>
    </form>
  );
}
