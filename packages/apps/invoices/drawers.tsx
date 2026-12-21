import { useState } from "react";
import { AlertCircle, ArrowRightLeft, Loader2, Plus, Printer, Trash2, Wallet } from "lucide-react";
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
import { InvoiceModel, type InvoiceDocType } from "./db";
import {
  convertQuotationToInvoice,
  createInvoice,
  fetchInvoiceCustomers,
  formatMoney,
  formatShortDate,
  INVOICE_STATUS_META,
  recordInvoicePayment,
  type InvoiceRow,
} from "./lib/invoiceData";
import { invoicesPermission } from "./permission";

function InvoiceCreateContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ docType?: InvoiceDocType; branchId?: number }, InvoiceRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";

  const customersState = useSync(() => fetchInvoiceCustomers(orgId), [orgId]);
  const customers = customersState.data ?? [];

  const [docType, setDocType] = useState<InvoiceDocType>(props.docType ?? "invoice");
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [items, setItems] = useState([{ description: "", quantity: "1", unitPrice: "0" }]);
  const [discount, setDiscount] = useState("0");
  const [tax, setTax] = useState("0");
  const [paid, setPaid] = useState("0");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!workspace || !user) return null;

  const subtotal = items.reduce(
    (s, i) => s + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0),
    0,
  );
  const total = Math.max(0, subtotal - (Number(discount) || 0) + (Number(tax) || 0));

  const handleSelectCustomer = (val: string) => {
    setCustomerId(val);
    const c = customers.find((item) => String(item.id) === val);
    if (c) {
      setCustomerName(c.name);
      setCustomerPhone(c.phone ?? "");
      setCustomerEmail(c.email ?? "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setError("Client name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await createInvoice({
        orgId,
        branchId: props.branchId || workspace.branch.id,
        customerId: customerId ? Number(customerId) : null,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || null,
        customerEmail: customerEmail.trim() || null,
        docType,
        items: items.map((i) => ({
          description: i.description,
          quantity: Number(i.quantity) || 1,
          unitPrice: Number(i.unitPrice) || 0,
        })),
        discountAmount: Number(discount) || 0,
        taxAmount: Number(tax) || 0,
        paidAmount: docType === "quotation" ? 0 : Number(paid) || 0,
        issueDate,
        dueDate: dueDate || null,
        note: note.trim() || null,
        userId: user.id,
      });
      toast.add({
        title: `${saved.invoiceNumber} created.`,
        type: "success",
      });
      success(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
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

          <div className="grid grid-cols-2 gap-1 rounded-lg border bg-muted/40 p-1">
            {(["invoice", "quotation"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDocType(t)}
                className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                  docType === t
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Select Existing Client (optional)</Label>
            <Select
              value={customerId}
              onValueChange={(v) => handleSelectCustomer(v ?? "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {customers.find((c) => String(c.id) === customerId)?.name ??
                    "Custom client"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Custom client</SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label>Client Name *</Label>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Client or company name"
                required
              />
            </div>
            <Input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Phone (optional)"
            />
            <Input
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="Email (optional)"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Issue Date</Label>
              <Input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Label>Line Items</Label>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { description: "", quantity: "1", unitPrice: "0" },
                  ])
                }
              >
                <Plus className="mr-1 size-3" />
                Add Item
              </Button>
            </div>

            <div className="space-y-2">
              {items.map((it, idx) => (
                <div key={idx} className="rounded-lg border p-2.5 space-y-2">
                  <div className="flex gap-2">
                    <Input
                      value={it.description}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, description: e.target.value }
                              : row,
                          ),
                        )
                      }
                      placeholder="Item or service description"
                      className="h-8 text-xs"
                    />
                    {items.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          setItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={it.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantity: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="Qty"
                      className="h-8 font-mono text-xs"
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={it.unitPrice}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, unitPrice: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="Unit Price"
                      className="h-8 font-mono text-xs"
                    />
                    <div className="flex h-8 items-center justify-end font-mono text-xs font-semibold">
                      {formatMoney(
                        (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
                        currency,
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Discount</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="h-8 font-mono text-xs"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs">Tax / VAT</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                className="h-8 font-mono text-xs"
              />
            </div>
            {docType === "invoice" && (
              <div className="flex flex-col gap-1">
                <Label className="text-xs">Paid Now</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paid}
                  onChange={(e) => setPaid(e.target.value)}
                  className="h-8 font-mono text-xs"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3.5 py-2.5 text-sm font-semibold">
            <span>Total</span>
            <span className="font-mono">{formatMoney(total, currency)}</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Note / Payment Terms</Label>
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Payment due within 15 days..."
            />
          </div>
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Save {docType === "quotation" ? "Quotation" : "Invoice"}
        </Button>
      </div>
    </form>
  );
}

function InvoiceViewContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ invoice: InvoiceRow }, InvoiceRow>) {
  const workspace = useUserBranchWorkspace();
  const currency = workspace?.org.currency ?? "BDT";
  const canManage = invoicesPermission.has("manage");
  const canDelete = invoicesPermission.has("delete");

  const [inv, setInv] = useState(props.invoice);
  const [payAmount, setPayAmount] = useState("");
  const [busy, setBusy] = useState(false);

  const handlePay = async () => {
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    setBusy(true);
    try {
      const updated = await recordInvoicePayment(inv, amt);
      setInv(updated);
      setPayAmount("");
      toast.add({ title: "Payment recorded.", type: "success" });
      success(updated);
    } finally {
      setBusy(false);
    }
  };

  const handleConvert = async () => {
    setBusy(true);
    try {
      const updated = await convertQuotationToInvoice(inv);
      setInv(updated);
      toast.add({
        title: `Converted to ${updated.invoiceNumber}.`,
        type: "success",
      });
      success(updated);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    await Confirm.danger({
      title: `Delete ${inv.invoiceNumber}?`,
      description: "This document will be permanently removed.",
      onConfirm: async () => {
        await InvoiceModel.delete({ where: { id: inv.id } });
        toast.add({ title: `${inv.invoiceNumber} deleted.`, type: "success" });
        success(inv);
      },
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="capitalize text-[10px]">
                {inv.docType}
              </Badge>
              <Badge variant={INVOICE_STATUS_META[inv.status].variant}>
                {INVOICE_STATUS_META[inv.status].label}
              </Badge>
            </div>
            <Button
              size="xs"
              variant="outline"
              onClick={() => window.print()}
            >
              <Printer className="mr-1 size-3" />
              Print
            </Button>
          </div>

          <div className="rounded-lg border p-3.5 text-xs space-y-1">
            <p className="font-semibold text-sm">{inv.customerName}</p>
            {inv.customerPhone && (
              <p className="text-muted-foreground">{inv.customerPhone}</p>
            )}
            {inv.customerEmail && (
              <p className="text-muted-foreground">{inv.customerEmail}</p>
            )}
            <p className="pt-1 text-muted-foreground">
              Issued: {formatShortDate(inv.issueDate)}
              {inv.dueDate ? ` · Due: ${formatShortDate(inv.dueDate)}` : ""}
            </p>
          </div>

          <div className="divide-y rounded-lg border">
            {inv.items.map((it, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium">{it.description}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {it.quantity} × {formatMoney(it.unitPrice, currency)}
                  </div>
                </div>
                <span className="font-mono font-semibold">
                  {formatMoney(it.total, currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 border-t pt-3 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-mono">{formatMoney(inv.subtotal, currency)}</span>
            </div>
            {inv.discountAmount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Discount</span>
                <span className="font-mono">-{formatMoney(inv.discountAmount, currency)}</span>
              </div>
            )}
            {inv.taxAmount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Tax</span>
                <span className="font-mono">+{formatMoney(inv.taxAmount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-2 text-sm font-semibold">
              <span>Total</span>
              <span className="font-mono">{formatMoney(inv.totalAmount, currency)}</span>
            </div>
            {inv.docType === "invoice" && (
              <>
                <div className="flex justify-between text-emerald-500">
                  <span>Paid</span>
                  <span className="font-mono">{formatMoney(inv.paidAmount, currency)}</span>
                </div>
                <div className="flex justify-between text-rose-500">
                  <span>Due</span>
                  <span className="font-mono">{formatMoney(inv.dueAmount, currency)}</span>
                </div>
              </>
            )}
          </div>

          {canManage && inv.docType === "invoice" && inv.dueAmount > 0 && (
            <div className="flex items-center gap-2 rounded-lg border p-3">
              <Input
                type="number"
                min="0.01"
                step="0.01"
                placeholder={`Record payment (due ${inv.dueAmount})`}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="h-9 flex-1 font-mono text-xs"
              />
              <Button
                size="sm"
                className="h-9"
                disabled={busy || !Number(payAmount)}
                onClick={() => void handlePay()}
              >
                <Wallet className="mr-1.5 size-3.5" />
                Pay
              </Button>
            </div>
          )}

          {inv.note && (
            <p className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              {inv.note}
            </p>
          )}
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        {canDelete ? (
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
          {canManage && inv.docType === "quotation" && (
            <Button size="sm" disabled={busy} onClick={() => void handleConvert()}>
              <ArrowRightLeft className="mr-1.5 size-3.5" />
              Convert to Invoice
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export const invoiceDrawers: Record<string, AppDrawerConfig<any, any>> = {
  create: {
    title: "New Invoice / Quotation",
    description: "Create a professional client invoice or price quotation.",
    size: "lg",
    permission: "create",
    component: InvoiceCreateContent,
  },
  view: {
    title: "Invoice Details",
    description: "Review line items, record payments, or convert quotations.",
    size: "md",
    component: InvoiceViewContent,
  },
};
