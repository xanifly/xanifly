import { useEffect, useState } from "react";
import { Hash, Loader2, Percent, Save } from "lucide-react";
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
  Skeleton,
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

  const state = useSync(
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
        description="Configure SKU generation prefix and default tax rate for new products."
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
        <CardContent className="border-t pt-5">
          {state.isLoading ? (
            <Skeleton className="h-9 w-72" />
          ) : (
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
                Used when clicking Generate SKU or auto-generating on product creation (e.g. {form.skuPrefix || "PRD"}-AB12).
              </p>
            </div>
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
