import { useEffect, useState } from "react";
import { Boxes, Hash, Loader2, Package, Percent, Save } from "lucide-react";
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
import { ProductUnitModel } from "../../db";
import {
  DEFAULT_PRODUCT_SETTINGS,
  getProductSettings,
  saveProductSettings,
  type DefaultProductStatus,
  type DefaultProductType,
  type ProductSettingsData,
} from "../../lib/productSettings";

export default function ProductSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const hasInventoryApp = Boolean(
    workspace?.org.installedApps.includes("inventory"),
  );

  const state = useSync(
    () =>
      orgId
        ? getProductSettings(orgId)
        : Promise.resolve(DEFAULT_PRODUCT_SETTINGS),
    [orgId],
  );

  const unitsState = useSync(
    async () => {
      if (!orgId) return [] as Array<{ id: number; name: string; shortName: string }>;
      const rows = (await ProductUnitModel.find({
        where: { organization: orgId },
        select: { id: true, name: true, shortName: true },
        order: { name: "asc" },
      }).catch(() => [])) as any[];
      return (rows ?? []).map((u) => ({
        id: Number(u.id),
        name: String(u.name ?? ""),
        shortName: String(u.shortName ?? ""),
      }));
    },
    [orgId],
  );
  const units = unitsState.data ?? [];

  const [form, setForm] = useState<ProductSettingsData>(
    DEFAULT_PRODUCT_SETTINGS,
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
      const saved = await saveProductSettings(orgId, form);
      setForm(saved);
      toast.add({ title: "Product settings saved.", type: "success" });
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to save product settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <SectionPageHeader
        title="Product Settings"
        description="Configure SKU prefix, tax rate, and defaults for new products."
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

      {/* Product Defaults */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400">
              <Package className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Product Defaults
              </CardTitle>
              <CardDescription>
                Pre-selected values when creating a new catalog item.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="border-t pt-5">
          {state.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="default-type">Default Product Type</Label>
                <Select
                  value={form.defaultProductType}
                  onValueChange={(v) =>
                    v &&
                    setForm((prev) => ({
                      ...prev,
                      defaultProductType: v as DefaultProductType,
                    }))
                  }
                >
                  <SelectTrigger id="default-type" className="w-full">
                    <SelectValue className="capitalize" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="physical">Physical</SelectItem>
                    <SelectItem value="digital">Digital</SelectItem>
                    <SelectItem value="service">Service</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="default-status">Default Status</Label>
                <Select
                  value={form.defaultStatus}
                  onValueChange={(v) =>
                    v &&
                    setForm((prev) => ({
                      ...prev,
                      defaultStatus: v as DefaultProductStatus,
                    }))
                  }
                >
                  <SelectTrigger id="default-status" className="w-full">
                    <SelectValue className="capitalize" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="default-unit">Default Unit</Label>
                <Select
                  value={form.defaultUnitId ? String(form.defaultUnitId) : "none"}
                  onValueChange={(v) =>
                    setForm((prev) => ({
                      ...prev,
                      defaultUnitId: !v || v === "none" ? null : Number(v),
                    }))
                  }
                >
                  <SelectTrigger id="default-unit" className="w-full">
                    <SelectValue>
                      {form.defaultUnitId
                        ? (() => {
                            const u = units.find((item) => item.id === form.defaultUnitId);
                            return u ? `${u.name} (${u.shortName})` : "None";
                          })()
                        : "None"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {units.map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.name} ({u.shortName})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Track Inventory Default (only when Inventory app is installed) */}
      {hasInventoryApp && (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Boxes className="size-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-semibold">
                    Track Inventory by Default
                  </CardTitle>
                  <CardDescription>
                    Automatically enable stock tracking when creating new physical products.
                  </CardDescription>
                </div>
              </div>
              {state.isLoading ? (
                <Skeleton className="h-5 w-9 rounded-full" />
              ) : (
                <Switch
                  checked={form.defaultTrackInventory}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({
                      ...prev,
                      defaultTrackInventory: checked,
                    }))
                  }
                />
              )}
            </div>
          </CardHeader>
        </Card>
      )}

      {/* SKU Generation */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400">
                <Hash className="size-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">
                  SKU Generation
                </CardTitle>
                <CardDescription>
                  Automatically assign a SKU code on save when left blank, using your custom prefix.
                </CardDescription>
              </div>
            </div>
            {state.isLoading ? (
              <Skeleton className="h-5 w-9 rounded-full" />
            ) : (
              <Switch
                checked={form.autoGenerateSku}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, autoGenerateSku: checked }))
                }
              />
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 border-t pt-5">
          {state.isLoading ? (
            <Skeleton className="h-9 w-72" />
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="sku-prefix">SKU Prefix</Label>
                <Input
                  id="sku-prefix"
                  className="w-full sm:w-72"
                  value={form.skuPrefix}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      skuPrefix: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="PRD"
                  maxLength={12}
                />
                <p className="text-xs text-muted-foreground">
                  Used when clicking Generate SKU or auto-generating on product creation (e.g.{" "}
                  {form.skuPrefix || "PRD"}-AB12).
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 border-t pt-4">
                <div>
                  <div className="text-sm font-medium">
                    Unique SKU Validation
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Prevent duplicate SKU codes across products and variants.
                  </p>
                </div>
                <Switch
                  checked={form.uniqueSkuValidation}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({
                      ...prev,
                      uniqueSkuValidation: checked,
                    }))
                  }
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Default Tax Rate */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Percent className="size-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-semibold">
                Tax Defaults
              </CardTitle>
              <CardDescription>
                Pre-fill the tax rate automatically when creating new catalog items.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="border-t pt-5">
          {state.isLoading ? (
            <Skeleton className="h-9 w-40" />
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="default-tax">Default Tax Rate (%)</Label>
              <Input
                id="default-tax"
                type="number"
                min={0}
                max={100}
                step="0.01"
                className="w-full sm:w-40"
                value={String(form.defaultTaxRate)}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    defaultTaxRate: Math.max(0, Number(e.target.value) || 0),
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
