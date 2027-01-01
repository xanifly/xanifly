import { useEffect, useState } from "react";
import { Loader2, Save, Settings } from "lucide-react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  toast,
} from "xanos/ui";
import {
  DEFAULT_PRODUCT_SETTINGS,
  getProductSettings,
  saveProductSettings,
  type BarcodeLabelSize,
  type ProductSettingsData,
} from "../../lib/productSettings";

export default function ProductSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const settingsState = useSync(
    () => (orgId ? getProductSettings(orgId) : Promise.resolve(DEFAULT_PRODUCT_SETTINGS)),
    [orgId],
  );

  const [form, setForm] = useState<ProductSettingsData>(DEFAULT_PRODUCT_SETTINGS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settingsState.data) {
      setForm(settingsState.data);
    }
  }, [settingsState.data]);

  if (!workspace) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveProductSettings(orgId, form);
      setForm(saved);
      toast.add({ title: "Product settings saved.", type: "success" });
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to save settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Settings className="size-4" />
          </span>
          <div>
            <h1 className="text-base font-semibold">Product Settings</h1>
            <p className="text-xs text-muted-foreground">
              Defaults for SKU generation, tax rate, stock alerts, and barcode labels.
            </p>
          </div>
        </div>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Save className="mr-1.5 size-3.5" />}
          Save Settings
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">SKU & Tax Defaults</CardTitle>
          <CardDescription className="text-xs">
            Applied automatically when creating new catalog items.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:col-span-2">
            <div>
              <Label htmlFor="auto-sku" className="text-xs font-medium">
                Auto-generate SKU
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Automatically assign a sequential SKU code if left blank.
              </p>
            </div>
            <Switch
              id="auto-sku"
              checked={form.autoGenerateSku}
              onCheckedChange={(checked) =>
                setForm((prev) => ({ ...prev, autoGenerateSku: checked }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sku-prefix" className="text-xs">
              SKU Prefix
            </Label>
            <Input
              id="sku-prefix"
              value={form.skuPrefix}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, skuPrefix: e.target.value.toUpperCase() }))
              }
              placeholder="PRD"
              maxLength={12}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="default-tax" className="text-xs">
              Default Tax Rate (%)
            </Label>
            <Input
              id="default-tax"
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={String(form.defaultTaxRate)}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  defaultTaxRate: Math.max(0, Number(e.target.value) || 0),
                }))
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Alerts & Labels</CardTitle>
          <CardDescription className="text-xs">
            Configure low-stock warning thresholds and default barcode label size.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="low-stock" className="text-xs">
              Low Stock Alert Threshold
            </Label>
            <Input
              id="low-stock"
              type="number"
              min={0}
              step={1}
              value={String(form.lowStockAlertThreshold)}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  lowStockAlertThreshold: Math.max(0, Math.round(Number(e.target.value) || 0)),
                }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="barcode-size" className="text-xs">
              Default Barcode Label Size
            </Label>
            <Select
              value={form.defaultBarcodeSize}
              onValueChange={(value) => {
                if (value === "small" || value === "medium" || value === "large") {
                  setForm((prev) => ({
                    ...prev,
                    defaultBarcodeSize: value as BarcodeLabelSize,
                  }));
                }
              }}
            >
              <SelectTrigger id="barcode-size">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="small">Small (38 × 25 mm)</SelectItem>
                <SelectItem value="medium">Medium (50 × 30 mm)</SelectItem>
                <SelectItem value="large">Large (75 × 50 mm)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
