import { useEffect, useMemo, useState } from "react";
import { navigate } from "xanix";
import {
  AlertTriangle,
  FileText,
  Loader2,
  MapPin,
  PackageCheck,
  PlugZap,
  Plus,
  Save,
  Trash2,
  Truck,
} from "lucide-react";
import { useSync } from "xansync";
import {
  fetchOrgIntegrations,
  getRegisteredIntegrations,
  orgBranchHref,
  type ConnectedIntegrationConfig,
} from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from "xanos/ui";
import {
  DEFAULT_SHIPMENT_SETTINGS,
  getShipmentSettings,
  saveShipmentSettings,
  type ShipmentSettingsData,
} from "../../lib/shipmentSettings";
import { shipmentsPermission } from "../../permission";

const DELAY_PRESETS = [
  { label: "3 days", days: 3 },
  { label: "5 days", days: 5 },
  { label: "7 days", days: 7 },
  { label: "10 days", days: 10 },
  { label: "14 days", days: 14 },
];

export default function ShipmentsSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canManage = shipmentsPermission.has("manage");

  const state = useSync(
    () =>
      orgId
        ? getShipmentSettings(orgId)
        : Promise.resolve(DEFAULT_SHIPMENT_SETTINGS),
    [orgId],
  );

  const integrationsState = useSync(
    () => (orgId ? fetchOrgIntegrations(orgId) : Promise.resolve([])),
    [orgId],
  );

  const connectedCouriers = useMemo(() => {
    const connections: ConnectedIntegrationConfig[] = Array.isArray(
      integrationsState.data,
    )
      ? integrationsState.data
      : [];
    const shippingById = new Map(
      getRegisteredIntegrations()
        .filter((item) => item.category === "shipping")
        .map((item) => [item.id, item]),
    );
    const seen = new Set<string>();
    const list: Array<{ id: string; name: string }> = [];
    for (const conn of connections) {
      const def = shippingById.get(conn.integrationId);
      if (!def || seen.has(def.id)) continue;
      seen.add(def.id);
      list.push({ id: def.id, name: def.name });
    }
    return list;
  }, [integrationsState.data]);

  const [form, setForm] = useState<ShipmentSettingsData>(
    DEFAULT_SHIPMENT_SETTINGS,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (state.data) {
      setForm(state.data);
    }
  }, [state.data]);

  if (!workspace) return null;

  async function handleSave() {
    if (!orgId || !canManage) return;
    setSaving(true);
    try {
      const saved = await saveShipmentSettings(orgId, form);
      setForm(saved);
      toast.add({ title: "Shipment settings saved.", type: "success" });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to save shipment settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <SectionPageHeader
        title="Shipment Settings"
        description="Configure default courier, shipping fees, automation, and delivery alerts for this organization."
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => void handleSave()}
              disabled={saving || state.isLoading}
            >
              {saving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 size-4" />
              )}
              Save Settings
            </Button>
          ) : (
            <Badge variant="secondary">Read only</Badge>
          )
        }
      />

      {/* Default Courier */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400">
              <Truck className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Default Courier
              </CardTitle>
              <CardDescription>
                Pre-select your preferred courier when creating new shipments.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="border-t pt-5">
          {state.isLoading || integrationsState.isLoading ? (
            <Skeleton className="h-9 w-72" />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="default-courier">Preferred Courier</Label>
                <Select
                  value={form.defaultCourier || "__none__"}
                  disabled={!canManage}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      defaultCourier: !value || value === "__none__" ? "" : value,
                    }))
                  }
                >
                  <SelectTrigger id="default-courier" className="w-full sm:w-72">
                    <SelectValue placeholder="No default courier">
                      {form.defaultCourier || "No default courier"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">No default courier</SelectItem>
                    {connectedCouriers.map((courier) => (
                      <SelectItem key={courier.id} value={courier.name}>
                        {courier.name}
                      </SelectItem>
                    ))}
                    {form.defaultCourier &&
                      !connectedCouriers.some(
                        (c) => c.name === form.defaultCourier,
                      ) && (
                        <SelectItem value={form.defaultCourier}>
                          {form.defaultCourier} (disconnected)
                        </SelectItem>
                      )}
                  </SelectContent>
                </Select>
              </div>
              {connectedCouriers.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                  <span>
                    No shipping couriers are connected yet for this organization.
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      navigate(
                        `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/settings/integrations`,
                      )
                    }
                  >
                    <PlugZap className="mr-1 size-3.5" />
                    Connect Courier
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Showing {connectedCouriers.length} connected shipping courier(s) from Organization Settings → Integrations.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Default Shipping Zones */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <MapPin className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  Shipping Zones &amp; Default Fees
                </CardTitle>
                <CardDescription>
                  Add custom delivery zones (e.g. Inside City, Sub-Urban, Outside City, Express) with default charges.
                </CardDescription>
              </div>
            </div>
            {canManage && !state.isLoading && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    shippingZones: [
                      ...prev.shippingZones,
                      { name: "", fee: 0 },
                    ],
                  }))
                }
              >
                <Plus className="mr-1 size-3.5" />
                Add Zone
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="border-t pt-5">
          {state.isLoading ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : form.shippingZones.length === 0 ? (
            <div className="rounded-lg border border-dashed bg-muted/30 px-4 py-6 text-center text-xs text-muted-foreground">
              No shipping zones added yet. Click <strong>Add Zone</strong> to create one.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {form.shippingZones.map((zone, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_170px_130px_auto]"
                >
                  <Input
                    aria-label="Zone name"
                    placeholder="Zone name (e.g. Inside Dhaka)"
                    disabled={!canManage}
                    value={zone.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        shippingZones: prev.shippingZones.map((z, i) =>
                          i === idx ? { ...z, name: nextName } : z,
                        ),
                      }));
                    }}
                  />
                  <Select
                    value={zone.courier || "__any__"}
                    disabled={!canManage}
                    onValueChange={(value) => {
                      const nextCourier =
                        !value || value === "__any__" ? undefined : value;
                      setForm((prev) => ({
                        ...prev,
                        shippingZones: prev.shippingZones.map((z, i) =>
                          i === idx ? { ...z, courier: nextCourier } : z,
                        ),
                      }));
                    }}
                  >
                    <SelectTrigger aria-label="Zone courier" className="w-full">
                      <SelectValue placeholder="Any Courier">
                        {zone.courier || "Any Courier"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__any__">Any Courier</SelectItem>
                      {connectedCouriers.map((courier) => (
                        <SelectItem key={courier.id} value={courier.name}>
                          {courier.name}
                        </SelectItem>
                      ))}
                      {zone.courier &&
                        !connectedCouriers.some(
                          (c) => c.name === zone.courier,
                        ) && (
                          <SelectItem value={zone.courier}>
                            {zone.courier} (disconnected)
                          </SelectItem>
                        )}
                    </SelectContent>
                  </Select>
                  <div className="relative">
                    <Input
                      aria-label={`Fee in ${currency}`}
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="0"
                      className="pr-12 font-mono"
                      disabled={!canManage}
                      value={zone.fee}
                      onChange={(e) => {
                        const nextFee = Math.max(0, Number(e.target.value) || 0);
                        setForm((prev) => ({
                          ...prev,
                          shippingZones: prev.shippingZones.map((z, i) =>
                            i === idx ? { ...z, fee: nextFee } : z,
                          ),
                        }));
                      }}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[10px] font-medium text-muted-foreground">
                      {currency}
                    </span>
                  </div>
                  {canManage && (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      title="Remove zone"
                      aria-label="Remove zone"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          shippingZones: prev.shippingZones.filter(
                            (_, i) => i !== idx,
                          ),
                        }))
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                Leave courier as <strong>Any Courier</strong> for a fallback rate, or pick a specific courier to override the fee for that courier. Empty zone names are skipped when saving.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Auto-create Shipment on Order Confirm */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <PackageCheck className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  Auto-create Shipment on Order Confirm
                </CardTitle>
                <CardDescription>
                  Automatically create a pending shipment record when an order is marked as confirmed.
                </CardDescription>
              </div>
            </div>
            {state.isLoading ? (
              <Skeleton className="h-5 w-9 rounded-full" />
            ) : (
              <Switch
                checked={form.autoCreateOnOrderConfirm}
                disabled={!canManage}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({
                    ...prev,
                    autoCreateOnOrderConfirm: checked,
                  }))
                }
              />
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Return / Failed Delivery Alert */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  Delayed / Return Delivery Alert
                </CardTitle>
                <CardDescription>
                  Flag shipments that remain dispatched or in transit longer than the threshold.
                </CardDescription>
              </div>
            </div>
            {state.isLoading ? (
              <Skeleton className="h-5 w-9 rounded-full" />
            ) : (
              <Switch
                checked={form.delayedAlertEnabled}
                disabled={!canManage}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({
                    ...prev,
                    delayedAlertEnabled: checked,
                  }))
                }
              />
            )}
          </div>
        </CardHeader>
        <CardContent className="border-t pt-5">
          {state.isLoading ? (
            <Skeleton className="h-9 w-full" />
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="delayed-alert-days">
                Alert After (days in transit)
              </Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="delayed-alert-days"
                  type="number"
                  min={1}
                  max={60}
                  className="w-32"
                  disabled={!canManage || !form.delayedAlertEnabled}
                  value={form.delayedAlertDays}
                  onChange={(e) => {
                    const val = Math.min(
                      60,
                      Math.max(1, Math.round(Number(e.target.value) || 1)),
                    );
                    setForm((prev) => ({
                      ...prev,
                      delayedAlertDays: val,
                    }));
                  }}
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {DELAY_PRESETS.map((preset) => (
                    <Button
                      key={preset.days}
                      type="button"
                      size="xs"
                      variant={
                        form.delayedAlertDays === preset.days
                          ? "default"
                          : "outline"
                      }
                      disabled={!canManage || !form.delayedAlertEnabled}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          delayedAlertDays: preset.days,
                        }))
                      }
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Shipments stuck in <strong>dispatched</strong> or <strong>in transit</strong> for more than {form.delayedAlertDays} day(s) will be highlighted for follow-up.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Default Dispatch Note */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-500/15 text-slate-600 dark:text-slate-400">
              <FileText className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Default Dispatch Note
              </CardTitle>
              <CardDescription>
                Default instructions pre-filled on new parcel labels and dispatch notes.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="border-t pt-5">
          {state.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="default-dispatch-note">Dispatch Note</Label>
              <Textarea
                id="default-dispatch-note"
                rows={3}
                disabled={!canManage}
                placeholder="e.g. Call before delivery"
                value={form.defaultDispatchNote}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultDispatchNote: e.target.value,
                  }))
                }
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
