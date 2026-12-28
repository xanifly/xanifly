import { useEffect, useState } from "react";
import { Calendar as CalendarIcon, Loader2, X } from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId } from "xanos";
import type { AppDrawerComponentProps, AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Calendar,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "xanos/ui";
import { CustomerModel } from "@xanos/customers/db";
import { ProductModel } from "@xanos/products/db";
import { SupplierModel } from "@xanos/suppliers/db";
import {
  WarrantyClaimModel,
  type WarrantyDirection,
  type WarrantyStatus,
} from "./db";
import {
  WARRANTY_DIRECTION_META,
  WARRANTY_DURATION_PRESETS,
  WARRANTY_STATUS_META,
  WARRANTY_STATUS_ORDER,
  addDaysYmd,
  generateWarrantyClaimNo,
  getTodayYmd,
  isWarrantyClosed,
} from "./lib/warrantyUtils";

function parseYmdDate(ymd?: string): Date | undefined {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatYmdDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDisplayDate(ymd?: string): string {
  const d = parseYmdDate(ymd);
  if (!d) return "";
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function WarrantyDatePicker({
  value,
  onChange,
  placeholder = "Select date",
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseYmdDate(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full justify-between px-3 text-left text-sm font-normal shadow-xs"
          >
            <span className={selected ? "text-foreground" : "text-muted-foreground"}>
              {selected ? formatDisplayDate(value) : placeholder}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-1">
              {selected && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear date"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onChange("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      e.preventDefault();
                      onChange("");
                    }
                  }}
                  className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </span>
              )}
              <CalendarIcon className="size-4 text-muted-foreground" />
            </span>
          </Button>
        }
      />
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          selected={selected}
          defaultMonth={selected}
          onSelect={(d) => {
            onChange(d ? formatYmdDate(d) : "");
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

type ClaimDrawerProps = {
  claim?: any;
  item?: any;
  defaultDirection?: WarrantyDirection;
};

function WarrantyClaimDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<ClaimDrawerProps>) {
  const workspace = useUserBranchWorkspace();
  const existing = props?.claim ?? props?.item ?? null;
  const isEdit = Boolean(existing?.id);

  const initialDirection: WarrantyDirection =
    existing?.direction ?? props?.defaultDirection ?? "supplier_send";
  const initialGivenDate = String(existing?.givenDate ?? getTodayYmd());
  const initialDuration = Number(existing?.durationDays ?? 15) || 15;

  const [direction, setDirection] =
    useState<WarrantyDirection>(initialDirection);
  const [productId, setProductId] = useState<string>(() => {
    const id = extractRelationId(existing?.product);
    return id ? String(id) : "";
  });
  const [productName, setProductName] = useState<string>(
    String(existing?.productName ?? ""),
  );
  const [serialNumber, setSerialNumber] = useState<string>(
    String(existing?.serialNumber ?? ""),
  );
  const [quantity, setQuantity] = useState<string>(
    String(existing?.quantity ?? 1),
  );
  const [customerId, setCustomerId] = useState<string>(() => {
    const id = extractRelationId(existing?.customer);
    return id ? String(id) : "";
  });
  const [supplierId, setSupplierId] = useState<string>(() => {
    const id = extractRelationId(existing?.supplier);
    return id ? String(id) : "";
  });
  const [givenDate, setGivenDate] = useState<string>(initialGivenDate);
  const [durationDays, setDurationDays] = useState<string>(
    String(initialDuration),
  );
  const [expectedReturnDate, setExpectedReturnDate] = useState<string>(
    String(
      existing?.expectedReturnDate ??
        addDaysYmd(initialGivenDate, initialDuration),
    ),
  );
  const [returnedDate, setReturnedDate] = useState<string>(
    String(existing?.returnedDate ?? ""),
  );
  const [status, setStatus] = useState<WarrantyStatus>(
    existing?.status ??
      (initialDirection === "supplier_send" ? "sent_to_supplier" : "received"),
  );
  const [serviceCost, setServiceCost] = useState<string>(
    String(existing?.serviceCost ?? "0"),
  );
  const [issueNote, setIssueNote] = useState<string>(
    String(existing?.issueNote ?? ""),
  );
  const [resolutionNote, setResolutionNote] = useState<string>(
    String(existing?.resolutionNote ?? ""),
  );
  const [saving, setSaving] = useState(false);

  const { data: lookupData } = useSync(async () => {
    if (!workspace?.org.id) {
      return { products: [], customers: [], suppliers: [] };
    }
    const [products, customers, suppliers] = await Promise.all([
      ProductModel.find({
        where: { organization: workspace.org.id },
        select: { id: true, name: true, sku: true },
        order: { name: "asc" },
        limit: { take: 200 },
      }),
      CustomerModel.find({
        where: { organization: workspace.org.id },
        select: { id: true, name: true, phone: true },
        order: { name: "asc" },
        limit: { take: 200 },
      }),
      SupplierModel.find({
        where: { organization: workspace.org.id },
        select: { id: true, name: true, phone: true },
        order: { name: "asc" },
        limit: { take: 200 },
      }),
    ]);
    return {
      products: products ?? [],
      customers: customers ?? [],
      suppliers: suppliers ?? [],
    };
  }, [workspace?.org.id]);

  const products = lookupData?.products ?? [];
  const customers = lookupData?.customers ?? [];
  const suppliers = lookupData?.suppliers ?? [];

  useEffect(() => {
    if (!isEdit && status === "received" && direction === "supplier_send") {
      setStatus("sent_to_supplier");
    } else if (
      !isEdit &&
      status === "sent_to_supplier" &&
      direction === "customer_claim"
    ) {
      setStatus("received");
    }
  }, [direction, isEdit, status]);

  if (!workspace) return null;

  const applyDuration = (days: number, baseDate = givenDate) => {
    const safeDays = Math.max(0, Math.round(days) || 0);
    setDurationDays(String(safeDays));
    setExpectedReturnDate(addDaysYmd(baseDate, safeDays));
  };

  const handleProductSelect = (val: string | null) => {
    const next = val ? String(val) : "";
    setProductId(next);
    if (next) {
      const matched = products.find((p: any) => String(p.id) === next);
      if (matched?.name) setProductName(String(matched.name));
    }
  };

  const handleStatusChange = (val: string | null) => {
    if (!val) return;
    const next = val as WarrantyStatus;
    setStatus(next);
    if (isWarrantyClosed(next) && !returnedDate) {
      setReturnedDate(getTodayYmd());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) {
      toast.add({ title: "Product name is required.", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const safeQty = Math.max(1, Math.round(Number(quantity) || 1));
      const safeDuration = Math.max(0, Math.round(Number(durationDays) || 0));
      const safeCost = Math.max(0, Number(serviceCost) || 0);

      const data = {
        organization: workspace.org.id,
        branch: workspace.branch.id,
        direction,
        product: productId ? Number(productId) : null,
        productName: productName.trim(),
        serialNumber: serialNumber.trim() || null,
        quantity: safeQty,
        customer: customerId ? Number(customerId) : null,
        supplier: supplierId ? Number(supplierId) : null,
        givenDate: givenDate || getTodayYmd(),
        durationDays: safeDuration,
        expectedReturnDate:
          expectedReturnDate || addDaysYmd(givenDate || getTodayYmd(), safeDuration),
        returnedDate: returnedDate.trim() || null,
        status,
        serviceCost: safeCost,
        issueNote: issueNote.trim() || null,
        resolutionNote: resolutionNote.trim() || null,
      };

      if (isEdit && existing?.id) {
        await WarrantyClaimModel.update({
          where: { id: existing.id },
          data,
        });
        toast.add({ title: "Warranty claim updated.", type: "success" });
      } else {
        await WarrantyClaimModel.create({
          data: {
            ...data,
            claimNo: generateWarrantyClaimNo(),
          },
        });
        toast.add({ title: "Warranty claim created.", type: "success" });
      }
      success();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to save warranty claim.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex h-full min-h-0 flex-1 flex-col"
    >
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-5">
          {/* Direction selector */}
          <div className="space-y-1.5">
            <Label>Type</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["supplier_send", "customer_claim"] as WarrantyDirection[]).map(
                (key) => {
                  const active = direction === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDirection(key)}
                      className={`rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                      }`}
                    >
                      {WARRANTY_DIRECTION_META[key].label}
                    </button>
                  );
                },
              )}
            </div>
          </div>

          {/* Product */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Select Product (optional)</Label>
              <Select
                value={productId || null}
                onValueChange={handleProductSelect}
              >
                <SelectTrigger
                  className="w-full"
                  onClear={productId ? () => setProductId("") : undefined}
                  clearLabel="Clear product"
                >
                  <SelectValue placeholder="Select product">
                    {productId
                      ? (products.find((p: any) => String(p.id) === productId)?.name ?? "Select product")
                      : "Select product"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {products.map((p: any) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wrn-product-name">Product Name *</Label>
              <Input
                id="wrn-product-name"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. HP Charger 65W"
                required
              />
            </div>
          </div>

          {/* Serial & Qty */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="wrn-serial">Serial / IMEI / Tag</Label>
              <Input
                id="wrn-serial"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="Optional serial number"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wrn-qty">Qty</Label>
              <Input
                id="wrn-qty"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
          </div>

          {/* Supplier & Customer */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Supplier / Service Center</Label>
              <Select
                value={supplierId || null}
                onValueChange={(val) => setSupplierId(val ? String(val) : "")}
              >
                <SelectTrigger
                  className="w-full"
                  onClear={supplierId ? () => setSupplierId("") : undefined}
                  clearLabel="Clear supplier"
                >
                  <SelectValue placeholder="Select supplier">
                    {supplierId
                      ? (suppliers.find((s: any) => String(s.id) === supplierId)?.name ?? "Select supplier")
                      : "Select supplier"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s: any) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Customer (optional)</Label>
              <Select
                value={customerId || null}
                onValueChange={(val) => setCustomerId(val ? String(val) : "")}
              >
                <SelectTrigger
                  className="w-full"
                  onClear={customerId ? () => setCustomerId("") : undefined}
                  clearLabel="Clear customer"
                >
                  <SelectValue placeholder="Select customer">
                    {customerId
                      ? (customers.find((c: any) => String(c.id) === customerId)?.name ?? "Select customer")
                      : "Select customer"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c: any) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Dates & Duration presets */}
          <div className="space-y-2 rounded-lg border bg-muted/20 p-3.5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Given Date</Label>
                <WarrantyDatePicker
                  value={givenDate}
                  onChange={(next) => {
                    setGivenDate(next);
                    if (next) {
                      setExpectedReturnDate(
                        addDaysYmd(next, Number(durationDays) || 0),
                      );
                    }
                  }}
                  placeholder="Given date"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wrn-duration">Duration (days)</Label>
                <Input
                  id="wrn-duration"
                  type="number"
                  min="0"
                  value={durationDays}
                  onChange={(e) => applyDuration(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Expected Return</Label>
                <WarrantyDatePicker
                  value={expectedReturnDate}
                  onChange={setExpectedReturnDate}
                  placeholder="Expected return"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="mr-1 text-xs text-muted-foreground">Quick:</span>
              {WARRANTY_DURATION_PRESETS.map((days) => {
                const active = Number(durationDays) === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => applyDuration(days)}
                    className={`rounded-md border px-2 py-0.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {days === 30 ? "1 mo (30d)" : days === 60 ? "2 mo (60d)" : `${days}d`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status & Returned Date & Cost */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={handleStatusChange}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WARRANTY_STATUS_ORDER.map((st) => (
                    <SelectItem key={st} value={st}>
                      {WARRANTY_STATUS_META[st].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Returned Date</Label>
              <WarrantyDatePicker
                value={returnedDate}
                onChange={setReturnedDate}
                placeholder="Not returned"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wrn-cost">Service Cost</Label>
              <Input
                id="wrn-cost"
                type="number"
                min="0"
                step="0.01"
                value={serviceCost}
                onChange={(e) => setServiceCost(e.target.value)}
              />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="wrn-issue">Issue / Problem Note</Label>
            <Textarea
              id="wrn-issue"
              rows={2}
              value={issueNote}
              onChange={(e) => setIssueNote(e.target.value)}
              placeholder="Describe the fault or warranty reason..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wrn-resolution">Resolution Note</Label>
            <Textarea
              id="wrn-resolution"
              rows={2}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Repaired details, replacement serial, or rejection reason..."
            />
          </div>
        </div>
      </ScrollArea>

      <div className="flex justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {isEdit ? "Update Claim" : "Save Warranty"}
        </Button>
      </div>
    </form>
  );
}

export const warrantyDrawers: Record<string, AppDrawerConfig<any, any>> = {
  claim: {
    title: "Warranty Claim",
    description:
      "Track products sent to suppliers or received from customers under warranty.",
    size: "lg",
    permission: "manage",
    component: WarrantyClaimDrawerContent,
  },
};
