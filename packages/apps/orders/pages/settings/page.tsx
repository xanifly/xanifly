import { useEffect, useState } from "react";
import { Clock, Gauge, Loader2, Save, ShieldAlert } from "lucide-react";
import { useSync } from "xansync";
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
  toast,
} from "xanos/ui";
import {
  DEFAULT_ORDER_SETTINGS,
  getOrderSettings,
  runAutoCancelOrders,
  saveOrderSettings,
  type DuplicateOrderAction,
  type OrderSettingsData,
} from "../../lib/orderSettings";
import { ordersPermission } from "../../permission";

const AUTO_CANCEL_DAY_PRESETS = [
  { label: "3 days", days: 3 },
  { label: "7 days", days: 7 },
  { label: "10 days", days: 10 },
  { label: "14 days", days: 14 },
  { label: "30 days", days: 30 },
];

const WINDOW_PRESETS = [
  { label: "5 min", minutes: 5 },
  { label: "10 min", minutes: 10 },
  { label: "30 min", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "24 hours", minutes: 1440 },
];

export default function OrdersSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = ordersPermission.has("manage");

  const state = useSync(
    () => (orgId ? getOrderSettings(orgId) : Promise.resolve(DEFAULT_ORDER_SETTINGS)),
    [orgId],
  );

  const [form, setForm] = useState<OrderSettingsData>(DEFAULT_ORDER_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [runningAutoCancel, setRunningAutoCancel] = useState(false);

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
      const saved = await saveOrderSettings(orgId, form);
      setForm(saved);
      toast.add({ title: "Order settings saved.", type: "success" });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to save order settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleRunAutoCancel() {
    if (!orgId || !canManage) return;
    setRunningAutoCancel(true);
    try {
      await saveOrderSettings(orgId, form);
      const res = await runAutoCancelOrders(orgId);
      toast.add({
        title:
          res.cancelledCount > 0
            ? `Auto-cancelled ${res.cancelledCount} stale order(s).`
            : "No stale pending or no-response orders found.",
        type: res.cancelledCount > 0 ? "success" : "info",
      });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to run auto-cancel.",
        type: "error",
      });
    } finally {
      setRunningAutoCancel(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <SectionPageHeader
        title="Order Settings"
        description="Configure duplicate order detection and order rules for this organization."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => void handleSave()} disabled={saving || state.isLoading}>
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

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <ShieldAlert className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  Duplicate Order Detection
                </CardTitle>
                <CardDescription>
                  Automatically detect repeat orders from chat, AI, social, or manual entry within a time window.
                </CardDescription>
              </div>
            </div>
            {state.isLoading ? (
              <Skeleton className="h-5 w-9 rounded-full" />
            ) : (
              <Switch
                checked={form.duplicateDetectionEnabled}
                disabled={!canManage}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({
                    ...prev,
                    duplicateDetectionEnabled: checked,
                  }))
                }
              />
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 border-t pt-5">
          {state.isLoading ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="dup-window">Detection Time Window (minutes)</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="dup-window"
                    type="number"
                    min={1}
                    max={10080}
                    className="w-32"
                    disabled={!canManage || !form.duplicateDetectionEnabled}
                    value={form.duplicateWindowMinutes}
                    onChange={(e) => {
                      const val = Math.min(
                        10080,
                        Math.max(1, Math.round(Number(e.target.value) || 1)),
                      );
                      setForm((prev) => ({
                        ...prev,
                        duplicateWindowMinutes: val,
                      }));
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {WINDOW_PRESETS.map((preset) => (
                      <Button
                        key={preset.minutes}
                        type="button"
                        size="xs"
                        variant={
                          form.duplicateWindowMinutes === preset.minutes
                            ? "default"
                            : "outline"
                        }
                        disabled={!canManage || !form.duplicateDetectionEnabled}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            duplicateWindowMinutes: preset.minutes,
                          }))
                        }
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Orders placed within the last {form.duplicateWindowMinutes} minute(s) will be checked. Cancelled and returned orders are ignored.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="dup-action">Action When Duplicate Detected</Label>
                <Select
                  value={form.duplicateAction}
                  disabled={!canManage || !form.duplicateDetectionEnabled}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      duplicateAction: (value === "block" ? "block" : "flag") as DuplicateOrderAction,
                    }))
                  }
                >
                  <SelectTrigger id="dup-action" className="w-full sm:w-72">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="flag">
                      Flag as duplicate (warn only)
                    </SelectItem>
                    <SelectItem value="block">
                      Block duplicate order
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {form.duplicateAction === "block"
                    ? "Automatically rejects matching orders placed within the time window so duplicates cannot be created."
                    : "Allows the order to be placed, but marks it as a duplicate and shows a warning for manual review."}
                </p>
              </div>

              <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-4">
                <div className="text-xs font-medium text-foreground">
                  Match Criteria
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-medium">Match by Customer</div>
                    <div className="text-[11px] text-muted-foreground">
                      Compare orders linked to the same customer record.
                    </div>
                  </div>
                  <Switch
                    checked={form.duplicateMatchCustomer}
                    disabled={!canManage || !form.duplicateDetectionEnabled}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({
                        ...prev,
                        duplicateMatchCustomer: checked,
                      }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between gap-4 border-t pt-3">
                  <div>
                    <div className="text-xs font-medium">Match by Phone Number</div>
                    <div className="text-[11px] text-muted-foreground">
                      Compare orders sharing the same phone number (useful for chat/social orders).
                    </div>
                  </div>
                  <Switch
                    checked={form.duplicateMatchPhone}
                    disabled={!canManage || !form.duplicateDetectionEnabled}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({
                        ...prev,
                        duplicateMatchPhone: checked,
                      }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between gap-4 border-t pt-3">
                  <div>
                    <div className="text-xs font-medium">Match by Product</div>
                    <div className="text-[11px] text-muted-foreground">
                      Only trigger when the new order includes at least one identical product.
                    </div>
                  </div>
                  <Switch
                    checked={form.duplicateMatchProduct}
                    disabled={!canManage || !form.duplicateDetectionEnabled}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({
                        ...prev,
                        duplicateMatchProduct: checked,
                      }))
                    }
                  />
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Gauge className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  Order Rate Limiting
                </CardTitle>
                <CardDescription>
                  Limit how many orders a single customer can place within a time window, even for different products.
                </CardDescription>
              </div>
            </div>
            {state.isLoading ? (
              <Skeleton className="h-5 w-9 rounded-full" />
            ) : (
              <Switch
                checked={form.rateLimitEnabled}
                disabled={!canManage}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({
                    ...prev,
                    rateLimitEnabled: checked,
                  }))
                }
              />
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 border-t pt-5">
          {state.isLoading ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="rate-max-orders">
                  Maximum Allowed Orders (per customer)
                </Label>
                <Input
                  id="rate-max-orders"
                  type="number"
                  min={1}
                  max={100}
                  className="w-32"
                  disabled={!canManage || !form.rateLimitEnabled}
                  value={form.rateLimitMaxOrders}
                  onChange={(e) => {
                    const val = Math.min(
                      100,
                      Math.max(1, Math.round(Number(e.target.value) || 1)),
                    );
                    setForm((prev) => ({
                      ...prev,
                      rateLimitMaxOrders: val,
                    }));
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  Applies individually per customer (matched by customer ID or phone number). Walk-in orders without a customer or phone are not limited.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="rate-window">Time Window (minutes)</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="rate-window"
                    type="number"
                    min={1}
                    max={10080}
                    className="w-32"
                    disabled={!canManage || !form.rateLimitEnabled}
                    value={form.rateLimitWindowMinutes}
                    onChange={(e) => {
                      const val = Math.min(
                        10080,
                        Math.max(1, Math.round(Number(e.target.value) || 1)),
                      );
                      setForm((prev) => ({
                        ...prev,
                        rateLimitWindowMinutes: val,
                      }));
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {WINDOW_PRESETS.map((preset) => (
                      <Button
                        key={preset.minutes}
                        type="button"
                        size="xs"
                        variant={
                          form.rateLimitWindowMinutes === preset.minutes
                            ? "default"
                            : "outline"
                        }
                        disabled={!canManage || !form.rateLimitEnabled}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            rateLimitWindowMinutes: preset.minutes,
                          }))
                        }
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Allows up to {form.rateLimitMaxOrders} order(s) per customer within {form.rateLimitWindowMinutes} minute(s). Cancelled and returned orders are ignored.
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <Clock className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  Auto-Cancellation
                </CardTitle>
                <CardDescription>
                  Cancel stale pending or no-response orders after a configurable number of days.
                </CardDescription>
              </div>
            </div>
            {state.isLoading ? (
              <Skeleton className="h-5 w-9 rounded-full" />
            ) : (
              <Switch
                checked={form.autoCancelEnabled}
                disabled={!canManage}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({
                    ...prev,
                    autoCancelEnabled: checked,
                  }))
                }
              />
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 border-t pt-5">
          {state.isLoading ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="auto-cancel-days">
                  Cancel After (days)
                </Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="auto-cancel-days"
                    type="number"
                    min={1}
                    max={90}
                    className="w-32"
                    disabled={!canManage || !form.autoCancelEnabled}
                    value={form.autoCancelDays}
                    onChange={(e) => {
                      const val = Math.min(
                        90,
                        Math.max(1, Math.round(Number(e.target.value) || 1)),
                      );
                      setForm((prev) => ({
                        ...prev,
                        autoCancelDays: val,
                      }));
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {AUTO_CANCEL_DAY_PRESETS.map((preset) => (
                      <Button
                        key={preset.days}
                        type="button"
                        size="xs"
                        variant={
                          form.autoCancelDays === preset.days
                            ? "default"
                            : "outline"
                        }
                        disabled={!canManage || !form.autoCancelEnabled}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            autoCancelDays: preset.days,
                          }))
                        }
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Only cancels <strong>pending</strong> or <strong>no response</strong> orders older than {form.autoCancelDays} day(s). Confirmed, shipped, and delivered orders are never auto-cancelled.
                </p>
              </div>
              {canManage && form.autoCancelEnabled && (
                <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 px-4 py-3">
                  <span className="text-xs text-muted-foreground">
                    Save and check for stale orders right now.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={runningAutoCancel || saving}
                    onClick={() => void handleRunAutoCancel()}
                  >
                    {runningAutoCancel && (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    )}
                    Run Now
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
