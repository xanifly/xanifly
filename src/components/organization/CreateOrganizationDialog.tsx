import { useMemo, useState } from "react";
import { AlertCircleIcon, Building2, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  BUSINESS_TYPES,
  getDefaultAppIdsForBusinessType,
  getGroupedBusinessTypes,
  type BusinessTypeKey,
} from "@/config/businessApps";
import { getRegisteredApps } from "@/lib/appRegistry";
import { createOrganization } from "@/lib/workspace";

type CreateOrganizationDialogProps = {
  userId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (created: {
    organizationId: number;
    orgSlug: string;
    branchId: number;
    branchCode: string;
  }) => void | Promise<void>;
};

function formatAppLabel(appId: string, registeredMap: Map<string, string>) {
  return (
    registeredMap.get(appId) ??
    appId
      .split(/[_-]+/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

export function CreateOrganizationDialog({
  userId,
  open,
  onOpenChange,
  onCreated,
}: CreateOrganizationDialogProps) {
  const groupedTypes = useMemo(() => getGroupedBusinessTypes(), []);
  const registeredOrgApps = useMemo(() => getRegisteredApps("organization"), []);

  const registeredLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const app of registeredOrgApps) {
      map.set(app.id, app.name);
    }
    return map;
  }, [registeredOrgApps]);

  const [name, setName] = useState("");
  const [branchName, setBranchName] = useState("Main Branch");
  const [businessType, setBusinessType] =
    useState<BusinessTypeKey>("retail_store");
  const [currency, setCurrency] = useState("USD");
  const [selectedApps, setSelectedApps] = useState<string[]>(() => [
    ...getDefaultAppIdsForBusinessType("retail_store"),
  ]);
  const [showMoreApps, setShowMoreApps] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultAppsForType = useMemo(
    () => getDefaultAppIdsForBusinessType(businessType),
    [businessType],
  );

  const extraDiscoverableApps = useMemo(() => {
    const defaultSet = new Set<string>(defaultAppsForType);
    const dynamicIds = registeredOrgApps.map((a) => a.id);
    const catalogIds = Array.from(
      new Set([
        ...dynamicIds,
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
        "loyalty",
        "shipments",
        "tables_kitchen",
        "production",
        "reports",
      ]),
    );
    return catalogIds.filter((id) => !defaultSet.has(id));
  }, [defaultAppsForType, registeredOrgApps]);

  const handleBusinessTypeChange = (nextType: string | null) => {
    if (!nextType || !(nextType in BUSINESS_TYPES)) return;
    const key = nextType as BusinessTypeKey;
    setBusinessType(key);
    setSelectedApps([...getDefaultAppIdsForBusinessType(key)]);
  };

  const toggleApp = (appId: string) => {
    setSelectedApps((prev) =>
      prev.includes(appId)
        ? prev.filter((item) => item !== appId)
        : [...prev, appId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const created = await createOrganization(userId, {
        name,
        businessType,
        currency,
        branchName,
        apps: selectedApps,
      });
      onOpenChange(false);
      setName("");
      if (onCreated) {
        await onCreated(created);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create organization",
      );
    } finally {
      setLoading(false);
    }
  };

  const currentTypeDef = BUSINESS_TYPES[businessType];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg shadow-none">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-md border bg-muted text-foreground">
              <Building2 className="size-4" />
            </div>
            <div>
              <DialogTitle>Create Organization</DialogTitle>
              <DialogDescription>
                Choose your business type to configure default apps.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="org-name">Organization name</Label>
              <Input
                id="org-name"
                placeholder="Acme Retail Ltd."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="org-branch">First branch name</Label>
              <Input
                id="org-branch"
                placeholder="Main Branch"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
            <div className="flex flex-col gap-1.5">
              <Label>Business type</Label>
              <Select
                value={businessType}
                onValueChange={handleBusinessTypeChange}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select business type" />
                </SelectTrigger>
                <SelectContent className="max-h-72 shadow-none">
                  {groupedTypes.map((group) => (
                    <SelectGroup key={group.category}>
                      <SelectLabel>{group.label}</SelectLabel>
                      {group.types.map((item) => (
                        <SelectItem key={item.key} value={item.key}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>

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
          </div>

          <div className="flex flex-col gap-3 rounded-md border bg-muted/40 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-foreground">
                  Included apps · {currentTypeDef.label}
                </span>
                <p className="text-[11px] text-muted-foreground">
                  {currentTypeDef.description}
                </p>
              </div>
              <Badge variant="secondary" className="shrink-0">
                {selectedApps.length} selected
              </Badge>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {defaultAppsForType.map((appId) => {
                const checked = selectedApps.includes(appId);
                return (
                  <label
                    key={appId}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => toggleApp(appId)}
                    />
                    <span>{formatAppLabel(appId, registeredLabelMap)}</span>
                  </label>
                );
              })}
            </div>

            <Separator />

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="w-full justify-between px-1 text-xs text-muted-foreground"
                onClick={() => setShowMoreApps((v) => !v)}
              >
                <span>
                  See more apps ({extraDiscoverableApps.length} available)
                </span>
                {showMoreApps ? (
                  <ChevronUp className="size-3.5" />
                ) : (
                  <ChevronDown className="size-3.5" />
                )}
              </Button>

              {showMoreApps && (
                <ScrollArea className="h-32 pr-2">
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {extraDiscoverableApps.map((appId) => {
                      const checked = selectedApps.includes(appId);
                      return (
                        <label
                          key={appId}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-card px-2 py-1 text-xs"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleApp(appId)}
                          />
                          <span>
                            {formatAppLabel(appId, registeredLabelMap)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="size-4 animate-spin" />}
              Create Organization
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
