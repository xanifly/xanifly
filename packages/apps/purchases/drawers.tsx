import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Auth, Confirm, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "xanos/ui";
import { PurchaseModel, type PurchaseStatus } from "./db";
import {
  createPurchaseOrder,
  EMPTY_PURCHASE_META,
  fetchPurchaseItems,
  fetchPurchaseMeta,
  receivePurchaseOrder,
  type PurchaseMetaVariant,
} from "./lib/purchaseData";
import {
  formatMoney,
  formatShortDate,
  PURCHASE_PAYMENT_META,
  PURCHASE_STATUS_META,
  type PurchaseRow,
} from "./lib/purchaseUtils";
import { purchasesPermission } from "./permission";

type DraftLine = {
  variant: PurchaseMetaVariant;
  quantity: string;
  unitCost: string;
};

function PurchaseCreateContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ branchId?: number }, PurchaseRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";

  const metaState = useSync(() => fetchPurchaseMeta(orgId), [orgId]);
  const meta = metaState.data ?? EMPTY_PURCHASE_META;

  const [supplierId, setSupplierId] = useState<string>("");
  const [branchId, setBranchId] = useState<string>(
    String(props.branchId || workspace?.branch.id || ""),
  );
  const [status, setStatus] = useState<PurchaseStatus>("ordered");
  const [variantPick, setVariantPick] = useState<string>("");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [shipping, setShipping] = useState("0");
  const [paid, setPaid] = useState("0");
  const [expectedDate, setExpectedDate] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!workspace || !user) return null;

  const addLine = () => {
    const v = meta.variants.find((item) => String(item.variantId) === variantPick);
    if (!v) return;
    if (lines.some((l) => l.variant.variantId === v.variantId)) {
      setLines((prev) =>
        prev.map((l) =>
          l.variant.variantId === v.variantId
            ? { ...l, quantity: String((Number(l.quantity) || 0) + 1) }
            : l,
        ),
      );
    } else {
      setLines((prev) => [
        ...prev,
        { variant: v, quantity: "1", unitCost: String(v.costPrice || 0) },
      ]);
    }
    setVariantPick("");
  };

  const subtotal = lines.reduce(
    (s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0),
    0,
  );
  const grandTotal = Math.max(
    0,
    subtotal - (Number(discount) || 0) + (Number(shipping) || 0),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) {
      setError("Add at least one product to the purchase order.");
      return;
    }
    const sup = meta.suppliers.find((s) => String(s.id) === supplierId);
    setSaving(true);
    setError(null);
    try {
      const saved = await createPurchaseOrder({
        orgId,
        branchId: Number(branchId) || workspace.branch.id,
        supplierId: sup ? sup.id : null,
        supplierName: sup ? sup.name : "Walk-in Vendor",
        lines: lines.map((l) => ({
          variant: l.variant,
          quantity: Math.max(0.001, Number(l.quantity) || 1),
          unitCost: Math.max(0, Number(l.unitCost) || 0),
        })),
        discountAmount: Number(discount) || 0,
        shippingCost: Number(shipping) || 0,
        paidAmount: Number(paid) || 0,
        status,
        expectedDate: expectedDate || null,
        note: note.trim() || null,
        userId: user.id,
      });
      toast.add({
        title: `${saved.poNumber} created.`,
        type: "success",
      });
      success(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save PO.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Supplier</Label>
              <Select
                value={supplierId}
                onValueChange={(v) => setSupplierId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {meta.suppliers.find((s) => String(s.id) === supplierId)
                      ?.name ?? "Select supplier"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Walk-in Vendor</SelectItem>
                  {meta.suppliers.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(v) =>
                  setStatus((v as PurchaseStatus) || "ordered")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{PURCHASE_STATUS_META[status].label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="ordered">Ordered</SelectItem>
                  <SelectItem value="received">Received (Stock In)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {workspace.org.isOwner && workspace.branches.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <Label>Receiving Branch</Label>
              <Select
                value={branchId}
                onValueChange={(v) => setBranchId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {workspace.branches.find((b) => String(b.id) === branchId)
                      ?.name ?? workspace.branch.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {workspace.branches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Add product line */}
          <div className="flex flex-col gap-2">
            <Label>Items</Label>
            <div className="flex gap-2">
              <Select
                value={variantPick}
                onValueChange={(v) => setVariantPick(v ?? "")}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue>
                    {(() => {
                      const v = meta.variants.find(
                        (i) => String(i.variantId) === variantPick,
                      );
                      return v
                        ? `${v.productName}${v.variantTitle !== "Default" ? ` (${v.variantTitle})` : ""}`
                        : "Pick product to add...";
                    })()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {meta.variants.map((v) => (
                    <SelectItem key={v.variantId} value={String(v.variantId)}>
                      {v.productName}
                      {v.variantTitle !== "Default" ? ` (${v.variantTitle})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                disabled={!variantPick}
                onClick={addLine}
              >
                <Plus className="size-4" />
              </Button>
            </div>

            {lines.length > 0 && (
              <div className="divide-y rounded-lg border">
                {lines.map((line, idx) => (
                  <div
                    key={line.variant.variantId}
                    className="flex flex-col gap-2 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">
                        {line.variant.productName}
                        {line.variant.variantTitle !== "Default"
                          ? ` · ${line.variant.variantTitle}`
                          : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        type="number"
                        min="0.001"
                        step="0.001"
                        placeholder="Qty"
                        value={line.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, quantity: e.target.value }
                                : item,
                            ),
                          )
                        }
                        className="h-8 text-xs font-mono"
                      />
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Unit Cost"
                        value={line.unitCost}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, unitCost: e.target.value }
                                : item,
                            ),
                          )
                        }
                        className="h-8 text-xs font-mono"
                      />
                      <div className="flex h-8 items-center justify-end font-mono text-xs font-semibold">
                        {formatMoney(
                          (Number(line.quantity) || 0) *
                            (Number(line.unitCost) || 0),
                          currency,
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Discount</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="h-9 font-mono text-xs"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Shipping</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={shipping}
                onChange={(e) => setShipping(e.target.value)}
                className="h-9 font-mono text-xs"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Paid Now</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={paid}
                onChange={(e) => setPaid(e.target.value)}
                className="h-9 font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3.5 py-2.5 text-sm font-semibold">
            <span>Total PO Value</span>
            <span className="font-mono">{formatMoney(grandTotal, currency)}</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="po-expected">Expected Date (optional)</Label>
            <Input
              id="po-expected"
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="po-note">Note (optional)</Label>
            <Textarea
              id="po-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Supplier invoice number or delivery note..."
            />
          </div>
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || lines.length === 0}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Create PO
        </Button>
      </div>
    </form>
  );
}

function PurchaseViewContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ purchase: PurchaseRow }, PurchaseRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const currency = workspace?.org.currency ?? "BDT";
  const canReceive = purchasesPermission.has("receive");
  const canDelete = purchasesPermission.has("delete");

  const [po, setPo] = useState(props.purchase);
  const [busy, setBusy] = useState(false);

  const itemsState = useSync(() => fetchPurchaseItems(po.id), [po.id]);
  const items = itemsState.data ?? [];

  const handleReceive = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const updated = await receivePurchaseOrder(po, user.id);
      setPo(updated);
      toast.add({
        title: `${po.poNumber} received & stock updated.`,
        type: "success",
      });
      success(updated);
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to receive PO.",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    await Confirm.danger({
      title: `Delete ${po.poNumber}?`,
      description: "This purchase order and its line items will be deleted.",
      onConfirm: async () => {
        await PurchaseModel.delete({ where: { id: po.id } });
        toast.add({ title: `${po.poNumber} deleted.`, type: "success" });
        success(po);
      },
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={PURCHASE_STATUS_META[po.status].variant}>
              {PURCHASE_STATUS_META[po.status].label}
            </Badge>
            <Badge variant={PURCHASE_PAYMENT_META[po.paymentStatus].variant}>
              {PURCHASE_PAYMENT_META[po.paymentStatus].label}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {formatShortDate(po.createdAt)}
            </span>
          </div>

          <div className="rounded-lg border p-3.5 text-xs">
            <p className="font-semibold text-foreground">{po.supplierName}</p>
            {po.expectedDate && (
              <p className="mt-1 text-muted-foreground">
                Expected: {formatShortDate(po.expectedDate)}
              </p>
            )}
            {po.receivedAt && (
              <p className="mt-1 text-emerald-500">
                Received: {formatShortDate(po.receivedAt)}
              </p>
            )}
            {po.note && (
              <p className="mt-1 text-muted-foreground">{po.note}</p>
            )}
          </div>

          <div className="divide-y rounded-lg border">
            {items.map((it) => (
              <div
                key={it.id}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">
                    {it.productName}
                    {it.variantTitle !== "Default" ? ` · ${it.variantTitle}` : ""}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {it.quantity} × {formatMoney(it.unitCost, currency)}
                  </div>
                </div>
                <span className="font-mono font-semibold">
                  {formatMoney(it.lineTotal, currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 border-t pt-3 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-mono">{formatMoney(po.subtotal, currency)}</span>
            </div>
            {po.discountAmount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Discount</span>
                <span className="font-mono">-{formatMoney(po.discountAmount, currency)}</span>
              </div>
            )}
            {po.shippingCost > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Shipping</span>
                <span className="font-mono">{formatMoney(po.shippingCost, currency)}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-2 text-sm font-semibold">
              <span>Total</span>
              <span className="font-mono">{formatMoney(po.totalAmount, currency)}</span>
            </div>
            <div className="flex justify-between text-emerald-500">
              <span>Paid</span>
              <span className="font-mono">{formatMoney(po.paidAmount, currency)}</span>
            </div>
            <div className="flex justify-between text-rose-500">
              <span>Due</span>
              <span className="font-mono">{formatMoney(po.dueAmount, currency)}</span>
            </div>
          </div>
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        {canDelete && po.status !== "received" ? (
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            disabled={busy}
            onClick={() => void handleDelete()}
          >
            <Trash2 className="mr-1.5 size-4" />
            Delete
          </Button>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={close}>
            Close
          </Button>
          {canReceive && (po.status === "draft" || po.status === "ordered") && (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void handleReceive()}
            >
              {busy ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-1.5 size-3.5" />
              )}
              Mark Received
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export const purchaseDrawers: Record<string, AppDrawerConfig<any, any>> = {
  create: {
    title: "New Purchase Order",
    description: "Order stock from a supplier and optionally receive immediately.",
    size: "lg",
    permission: "create",
    component: PurchaseCreateContent,
  },
  view: {
    title: "Purchase Order",
    description: "Review line items, payment balance, and receive stock.",
    size: "md",
    component: PurchaseViewContent,
  },
};
