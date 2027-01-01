import { useEffect, useState } from "react";
import { AlertTriangle, Boxes, Loader2, Printer, Save } from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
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
  DEFAULT_INVENTORY_SETTINGS,
  getInventorySettings,
  saveInventorySettings,
  type InventoryLabelSize,
  type InventorySettingsData,
} from "../../lib/inventorySettings";

export default function InventorySettingsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const state = useSync(
    () =>
      orgId
        ? getInventorySettings(orgId)
        : Promise.resolve(DEFAULT_INVENTORY_SETTINGS),
    [orgId],
  );

  const [form, setForm] = useState<InventorySettingsData>(
    DEFAULT_INVENTORY_SETTINGS,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (state.data) {
      setForm(state.data);
    }
  }, [state.data]);

  if (!workspace) return null;

  async function handleSave() {
    if (!orgId) return;
    setSaving(true);
    try {
      const saved = await saveInventorySettings(orgId, form);
      setForm(saved);
      toast.add({ title: "Inventory settings saved.", type: "success" });
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to save inventory settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <SectionPageHeader
        title="Inventory Settings"
        description="Configure low-stock alerts, stock rules, and default barcode label preferences."
        actions={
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
        }
      />

      {/* Low Stock Threshold */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Boxes className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Stock Alerts
              </CardTitle>
              <CardDescription>
                Default reorder point used for low-stock warnings across branches.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 border-t pt-5">
          {state.isLoading ? (
            <Skeleton className="h-9 w-40" />
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="reorder-point">Default Reorder Point</Label>
                <Input
                  id="reorder-point"
                  type="number"
                  min={0}
                  step={1}
                  className="w-full sm:w-40"
                  value={String(form.defaultReorderPoint)}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      defaultReorderPoint: Math.max(
                        0,
                        Math.round(Number(e.target.value) || 0),
                      ),
                    }))
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Items at or below this quantity are flagged as low stock.
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 border-t pt-4">
                <div>
                  <div className="text-sm font-medium">
                    Low Stock Notifications
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Notify team members when stock drops to or below the reorder point.
                  </p>
                </div>
                <Switch
                  checked={form.lowStockNotifications}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({
                      ...prev,
                      lowStockNotifications: checked,
                    }))
                  }
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Stock Rules */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Stock Rules
              </CardTitle>
              <CardDescription>
                Control reservations, negative stock, and adjustment requirements.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="border-t p-0">
          {state.isLoading ? (
            <div className="p-5">
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <div className="divide-y">
              <div className="flex items-center justify-between gap-4 px-6 py-3.5">
                <div>
                  <div className="text-sm font-medium">
                    Allow Negative Stock
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Let orders and POS sales continue even when branch stock reaches zero.
                  </p>
                </div>
                <Switch
                  checked={form.allowNegativeStock}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({
                      ...prev,
                      allowNegativeStock: checked,
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 px-6 py-3.5">
                <div>
                  <div className="text-sm font-medium">
                    Auto Reserve on Order
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Automatically reserve stock when an order is confirmed or processing.
                  </p>
                </div>
                <Switch
                  checked={form.autoReserveOnOrder}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({
                      ...prev,
                      autoReserveOnOrder: checked,
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 px-6 py-3.5">
                <div>
                  <div className="text-sm font-medium">
                    Reason Required for Adjustments
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Require staff to enter a note or reason before saving stock adjustments.
                  </p>
                </div>
                <Switch
                  checked={form.requireAdjustmentReason}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({
                      ...prev,
                      requireAdjustmentReason: checked,
                    }))
                  }
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Barcode Label Defaults */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Printer className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Barcode Label Defaults
              </CardTitle>
              <CardDescription>
                Default sticker size and visible fields when opening Barcode Labels.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 border-t pt-5">
          {state.isLoading ? (
            <Skeleton className="h-9 w-56" />
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="label-size">Default Label Size</Label>
                <Select
                  value={form.defaultLabelSize}
                  onValueChange={(v) =>
                    v &&
                    setForm((prev) => ({
                      ...prev,
                      defaultLabelSize: v as InventoryLabelSize,
                    }))
                  }
                >
                  <SelectTrigger id="label-size" className="w-full sm:w-56">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sm">Small (38 × 25 mm)</SelectItem>
                    <SelectItem value="md">Medium (50 × 30 mm)</SelectItem>
                    <SelectItem value="lg">Large (70 × 40 mm)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="divide-y rounded-lg border">
                <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                  <div>
                    <div className="text-sm font-medium">Show Store Name</div>
                    <div className="text-xs text-muted-foreground">
                      Print organization name at the top of each label
                    </div>
                  </div>
                  <Switch
                    checked={form.labelShowStore}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({ ...prev, labelShowStore: checked }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                  <div>
                    <div className="text-sm font-medium">Show Price</div>
                    <div className="text-xs text-muted-foreground">
                      Display product selling price on each sticker
                    </div>
                  </div>
                  <Switch
                    checked={form.labelShowPrice}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({ ...prev, labelShowPrice: checked }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                  <div>
                    <div className="text-sm font-medium">Show SKU</div>
                    <div className="text-xs text-muted-foreground">
                      Include SKU code beneath the barcode
                    </div>
                  </div>
                  <Switch
                    checked={form.labelShowSku}
                    onCheckedChange={(checked) =>
                      setForm((prev) => ({ ...prev, labelShowSku: checked }))
                    }
                  />
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
