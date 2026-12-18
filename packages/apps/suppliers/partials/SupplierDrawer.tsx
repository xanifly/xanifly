import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  ChevronDown,
  ChevronUp,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Textarea,
  toast,
} from "xanos/ui";
import {
  SupplierModel,
  type SupplierPaymentTerms,
  type SupplierStatus,
} from "../db";
import {
  generateSupplierCode,
  mapSupplierRow,
  PAYMENT_TERMS_LABELS,
  unwrapMutationRow,
  type SupplierRow,
} from "../lib/supplierUtils";

export function SupplierDrawer({
  open,
  orgId,
  userId,
  supplier,
  readOnly = false,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  userId: number;
  supplier: SupplierRow | null;
  readOnly?: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: SupplierRow, isNew: boolean) => void;
}) {
  const isEditing = Boolean(supplier);

  const [name, setName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<SupplierStatus>("active");
  const [paymentTerms, setPaymentTerms] =
    useState<SupplierPaymentTerms>("due_on_receipt");
  const [leadTimeDays, setLeadTimeDays] = useState("3");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [taxId, setTaxId] = useState("");
  const [website, setWebsite] = useState("");
  const [bankDetails, setBankDetails] = useState("");
  const [note, setNote] = useState("");
  const [showMore, setShowMore] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowMore(false);
    if (supplier) {
      setName(supplier.name);
      setContactPerson(supplier.contactPerson ?? "");
      setPhone(supplier.phone ?? "");
      setEmail(supplier.email ?? "");
      setCode(supplier.code ?? "");
      setStatus(supplier.status);
      setPaymentTerms(supplier.paymentTerms);
      setLeadTimeDays(String(supplier.leadTimeDays ?? 3));
      setCity(supplier.city ?? "");
      setAddress(supplier.address ?? "");
      setTaxId(supplier.taxId ?? "");
      setWebsite(supplier.website ?? "");
      setBankDetails(supplier.bankDetails ?? "");
      setNote(supplier.note ?? "");
    } else {
      setName("");
      setContactPerson("");
      setPhone("");
      setEmail("");
      setCode(generateSupplierCode());
      setStatus("active");
      setPaymentTerms("due_on_receipt");
      setLeadTimeDays("3");
      setCity("");
      setAddress("");
      setTaxId("");
      setWebsite("");
      setBankDetails("");
      setNote("");
    }
  }, [open, supplier]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;

    const cleanName = name.trim();
    if (!cleanName) {
      setError("Supplier / company name is required.");
      return;
    }

    const parsedLead = Number(leadTimeDays || "0");
    if (!Number.isFinite(parsedLead) || parsedLead < 0) {
      setError("Lead time days must be a non-negative whole number.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const payload = {
        organization: orgId,
        code: code.trim() || null,
        name: cleanName,
        contactPerson: contactPerson.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        website: website.trim() || null,
        taxId: taxId.trim() || null,
        address: address.trim() || null,
        city: city.trim() || null,
        paymentTerms,
        leadTimeDays: Math.floor(parsedLead),
        bankDetails: bankDetails.trim() || null,
        note: note.trim() || null,
        status,
        ...(!isEditing ? { createdBy: userId || null } : {}),
      };

      let savedId: number;
      if (isEditing && supplier) {
        await SupplierModel.update({
          where: { id: supplier.id },
          data: payload,
        });
        savedId = supplier.id;
      } else {
        const created = await SupplierModel.create({ data: payload });
        savedId = Number(unwrapMutationRow(created)?.id ?? 0);
      }

      const fresh = savedId ? await SupplierModel.findById(savedId) : null;
      const savedRow = mapSupplierRow(
        fresh ?? { id: savedId, ...payload },
      );

      toast.add({
        title: isEditing
          ? `${savedRow.name} updated.`
          : `${savedRow.name} added to suppliers.`,
        type: "success",
      });
      onSaved(savedRow, !isEditing);
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save supplier.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
      >
        <SheetHeader className="border-b px-4 py-3.5 sm:px-6 sm:py-4">
          <SheetTitle>
            {isEditing
              ? readOnly
                ? supplier?.name
                : `Edit ${supplier?.name}`
              : "Add Supplier"}
          </SheetTitle>
          <SheetDescription>
            {isEditing
              ? "Update vendor contacts, payment terms, and payout details."
              : "Save vendor details to manage purchases, lead times, and payable dues."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <fieldset
              disabled={readOnly || saving}
              className="flex min-w-0 flex-col gap-4 p-4 sm:gap-5 sm:p-6"
            >
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_136px]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sup-name">Vendor / Company Name</Label>
                  <Input
                    id="sup-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dhaka Textile Mills Ltd."
                    required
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
                      <SelectValue>
                        {status === "inactive" ? "Inactive" : "Active"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sup-contact">Contact Person</Label>
                  <Input
                    id="sup-contact"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="e.g. Kamal Hossain"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sup-phone">Phone Number</Label>
                  <Input
                    id="sup-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="018XXXXXXXX"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sup-email">Email</Label>
                  <Input
                    id="sup-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Optional"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sup-code">Vendor Code</Label>
                  <div className="flex gap-1.5">
                    <Input
                      id="sup-code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="SUP-0001"
                    />
                    <Button
                      type="button"
                      size="icon-lg"
                      variant="outline"
                      title="Generate Code"
                      onClick={() => setCode(generateSupplierCode())}
                    >
                      <Sparkles className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Payment Terms</Label>
                  <Select
                    value={paymentTerms}
                    onValueChange={(v) =>
                      setPaymentTerms(v as SupplierPaymentTerms)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {PAYMENT_TERMS_LABELS[paymentTerms]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PAYMENT_TERMS_LABELS).map(([k, lbl]) => (
                        <SelectItem key={k} value={k}>
                          {lbl}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sup-lead">Lead Time (Days)</Label>
                  <Input
                    id="sup-lead"
                    type="number"
                    step="1"
                    min="0"
                    value={leadTimeDays}
                    onChange={(e) => setLeadTimeDays(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sup-address">Address</Label>
                <Textarea
                  id="sup-address"
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Factory, warehouse, or office address..."
                />
              </div>

              <div className="flex flex-col gap-4 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowMore((p) => !p)}
                  className="flex items-center justify-between text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <span>
                    More details (City, Tax ID, Website, Bank Details, Notes)
                  </span>
                  {showMore ? (
                    <ChevronUp className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                </button>

                {showMore && (
                  <div className="flex flex-col gap-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="sup-city">City</Label>
                        <Input
                          id="sup-city"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Dhaka, Narayanganj..."
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="sup-tax">Tax / BIN / VAT ID</Label>
                        <Input
                          id="sup-tax"
                          value={taxId}
                          onChange={(e) => setTaxId(e.target.value)}
                          placeholder="Optional"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sup-website">Website</Label>
                      <Input
                        id="sup-website"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sup-bank">Bank / Payout Details</Label>
                      <Textarea
                        id="sup-bank"
                        rows={2}
                        value={bankDetails}
                        onChange={(e) => setBankDetails(e.target.value)}
                        placeholder="Bank name, account number, routing, or MFS wallet..."
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sup-note">Notes</Label>
                      <Textarea
                        id="sup-note"
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="MOQ, delivery schedule, or contract notes..."
                      />
                    </div>
                  </div>
                )}
              </div>
            </fieldset>
          </ScrollArea>

          <SheetFooter className="flex-row items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {readOnly ? "Close" : "Cancel"}
            </Button>
            {!readOnly && (
              <Button type="submit" disabled={saving}>
                {saving && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                {isEditing ? "Save Changes" : "Add Supplier"}
              </Button>
            )}
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
