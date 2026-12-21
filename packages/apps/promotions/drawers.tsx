import { useState } from "react";
import { Loader2 } from "lucide-react";
import { type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "xanos/ui";
import { CouponModel, type CouponType } from "./db";

export type CouponRow = {
  id: number;
  code: string;
  title: string;
  type: CouponType;
  value: number;
  minOrderAmount: number;
  usageLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  status: "active" | "inactive";
};

function CouponDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ coupon?: CouponRow | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.coupon ?? null;

  const [code, setCode] = useState(existing?.code ?? "");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [type, setType] = useState<CouponType>(existing?.type ?? "percent");
  const [value, setValue] = useState(String(existing?.value ?? 10));
  const [minOrder, setMinOrder] = useState(String(existing?.minOrderAmount ?? 0));
  const [usageLimit, setUsageLimit] = useState(
    existing?.usageLimit ? String(existing.usageLimit) : "",
  );
  const [expiresAt, setExpiresAt] = useState(
    existing?.expiresAt ? existing.expiresAt.slice(0, 10) : "",
  );
  const [status, setStatus] = useState<"active" | "inactive">(
    existing?.status ?? "active",
  );
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
    if (!cleanCode || !title.trim()) return;
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        code: cleanCode,
        title: title.trim(),
        type,
        value: Math.max(0, Number(value) || 0),
        minOrderAmount: Math.max(0, Number(minOrder) || 0),
        usageLimit: usageLimit.trim() ? Math.max(1, Number(usageLimit)) : null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        status,
      };
      if (existing) {
        await CouponModel.update({ where: { id: existing.id }, data });
        toast.add({ title: `Coupon ${cleanCode} updated.`, type: "success" });
      } else {
        await CouponModel.create({ data: { ...data, usedCount: 0 } });
        toast.add({ title: `Coupon ${cleanCode} created.`, type: "success" });
      }
      success();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <Label>Promo Code *</Label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. SAVE10, EID2026"
              className="font-mono uppercase"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Offer Title *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 10% Off First Order"
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Discount Type</Label>
              <Select
                value={type}
                onValueChange={(v) => setType(v === "flat" ? "flat" : "percent")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {type === "flat" ? "Flat Amount" : "Percentage (%)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">Percentage (%)</SelectItem>
                  <SelectItem value="flat">Flat Amount</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>
                Value ({type === "percent" ? "%" : workspace.org.currency})
              </Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Min Order Amount</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Usage Limit (optional)</Label>
              <Input
                type="number"
                min="1"
                placeholder="Unlimited"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Expiry Date (optional)</Label>
              <Input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(v) =>
                  setStatus(v === "inactive" ? "inactive" : "active")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{status}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Create Coupon"}
        </Button>
      </div>
    </form>
  );
}

export const promotionDrawers: Record<string, AppDrawerConfig<any, any>> = {
  coupon: {
    title: "Promo Coupon",
    description: "Create or edit a discount coupon code.",
    size: "md",
    permission: "manage",
    component: CouponDrawerContent,
  },
};
