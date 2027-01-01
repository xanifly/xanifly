import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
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
  Switch,
  toast,
} from "xanos/ui";
import {
  DEFAULT_PRODUCT_SETTINGS,
  getProductSettings,
  saveProductSettings,
  type ProductSettingsData,
} from "../../lib/productSettings";

export default function ProductSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const settingsState = useSync(
    () =>
      orgId
        ? getProductSettings(orgId)
        : Promise.resolve(DEFAULT_PRODUCT_SETTINGS),
    [orgId],
  );

  const [form, setForm] = useState<ProductSettingsData>(
    DEFAULT_PRODUCT_SETTINGS,
  );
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
    <form
      onSubmit={handleSave}
      className="mx-auto flex w-full max-w-3xl flex-col gap-5"
    >
      <SectionPageHeader
        title="Product Settings"
        description="Configure SKU generation prefix and default tax rate for new products."
        actions={
          <Button size="sm" type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="mr-1.5 size-4 animate-spin" />
            ) : (
              <Save className="mr-1.5 size-4" />
            )}
            Save Settings
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">
            SKU &amp; Tax Defaults
          </CardTitle>
          <CardDescription>
            Applied automatically when creating new catalog items.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 border-t pt-5 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-4 rounded-lg border p-4 sm:col-span-2">
            <div className="space-y-0.5">
              <Label htmlFor="auto-sku" className="text-sm font-medium">
                Auto-generate SKU
              </Label>
              <p className="text-xs text-muted-foreground">
                Automatically assign a SKU code on save if the SKU field is left
                blank.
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

          <div className="space-y-2">
            <Label htmlFor="sku-prefix">SKU Prefix</Label>
            <Input
              id="sku-prefix"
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="default-tax">Default Tax Rate (%)</Label>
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
    </form>
  );
}
