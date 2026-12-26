import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  ChevronDown,
  ChevronUp,
  Loader2,
  Sparkles,
  Upload,
  User as UserIcon,
} from "lucide-react";
import {
  Alert,
  AlertDescription,
  Avatar,
  AvatarFallback,
  AvatarImage,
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
import {
  CustomerModel,
  type CustomerStatus,
  type CustomerType,
} from "../db";
import {
  generateCustomerCode,
  mapCustomerRow,
  unwrapMutationRow,
  type BranchOption,
  type CustomerRow,
} from "../lib/customerUtils";

export function CustomerDrawer({
  open,
  orgId,
  userId,
  defaultBranchId,
  currency,
  branches,
  customer,
  initialName,
  initialPhone,
  readOnly = false,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  userId: number;
  defaultBranchId: number;
  currency: string;
  branches: readonly BranchOption[];
  customer: CustomerRow | null;
  initialName?: string;
  initialPhone?: string;
  readOnly?: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: CustomerRow, isNew: boolean) => void;
}) {
  const isEditing = Boolean(customer);

  const [name, setName] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [customerType, setCustomerType] = useState<CustomerType>("retail");
  const [status, setStatus] = useState<CustomerStatus>("active");
  const [branchId, setBranchId] = useState<string>("none");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [company, setCompany] = useState("");
  const [taxId, setTaxId] = useState("");
  const [creditLimit, setCreditLimit] = useState("0");
  const [tagsText, setTagsText] = useState("");
  const [note, setNote] = useState("");
  const [showMore, setShowMore] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowMore(false);
    if (customer) {
      setName(customer.name);
      setAvatarFile(null);
      setAvatarPreview(customer.avatar ?? null);
      setRemoveAvatar(false);
      setPhone(customer.phone ?? "");
      setEmail(customer.email ?? "");
      setCode(customer.code ?? "");
      setCustomerType(customer.customerType);
      setStatus(customer.status);
      setBranchId(customer.branchId ? String(customer.branchId) : "none");
      setCity(customer.city ?? "");
      setAddress(customer.address ?? "");
      setCompany(customer.company ?? "");
      setTaxId(customer.taxId ?? "");
      setCreditLimit(String(customer.creditLimit ?? 0));
      setTagsText(customer.tags.join(", "));
      setNote(customer.note ?? "");
    } else {
      setName(initialName?.trim() ?? "");
      setAvatarFile(null);
      setAvatarPreview(null);
      setRemoveAvatar(false);
      setPhone(initialPhone?.trim() ?? "");
      setEmail("");
      setCode(generateCustomerCode());
      setCustomerType("retail");
      setStatus("active");
      setBranchId(defaultBranchId ? String(defaultBranchId) : "none");
      setCity("");
      setAddress("");
      setCompany("");
      setTaxId("");
      setCreditLimit("0");
      setTagsText("");
      setNote("");
    }
  }, [open, customer, defaultBranchId, initialName, initialPhone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;

    const cleanName = name.trim();
    if (!cleanName) {
      setError("Customer name is required.");
      return;
    }

    const parsedLimit = Number(creditLimit || "0");
    if (!Number.isFinite(parsedLimit) || parsedLimit < 0) {
      setError("Credit limit must be a non-negative number.");
      return;
    }

    const parsedTags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    setSaving(true);
    setError(null);

    try {
      const payload = {
        organization: orgId,
        branch: branchId === "none" ? null : Number(branchId),
        code: code.trim() || null,
        name: cleanName,
        phone: phone.trim() || null,
        email: email.trim() || null,
        company: company.trim() || null,
        taxId: taxId.trim() || null,
        customerType,
        address: address.trim() || null,
        city: city.trim() || null,
        creditLimit: Number(parsedLimit.toFixed(2)),
        tags: parsedTags,
        note: note.trim() || null,
        status,
        ...(!isEditing ? { createdBy: userId || null } : {}),
        ...(avatarFile
          ? { avatar: avatarFile }
          : removeAvatar
            ? { avatar: null }
            : {}),
      };

      let savedId: number;
      if (isEditing && customer) {
        await CustomerModel.update({
          where: { id: customer.id },
          data: payload,
        });
        savedId = customer.id;
      } else {
        const created = await CustomerModel.create({ data: payload });
        savedId = Number(unwrapMutationRow(created)?.id ?? 0);
      }

      const fresh = savedId ? await CustomerModel.findById(savedId) : null;
      const savedRow = mapCustomerRow(
        fresh ?? { id: savedId, ...payload },
      );

      toast.add({
        title: isEditing
          ? `${savedRow.name} updated.`
          : `${savedRow.name} added to customers.`,
        type: "success",
      });
      onSaved(savedRow, !isEditing);
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save customer.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
        <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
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

              {/* Native Xansql Customer Photo Upload */}
              <div className="flex items-center gap-3.5">
                <Avatar className="size-14 shrink-0 border border-border/60">
                  {avatarPreview ? (
                    <AvatarImage
                      src={avatarPreview}
                      alt={name || "Customer"}
                      className="object-cover"
                    />
                  ) : null}
                  <AvatarFallback className="bg-muted text-muted-foreground">
                    {name.trim() ? (
                      name
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase() ?? "")
                        .join("")
                    ) : (
                      <UserIcon className="size-5" />
                    )}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <label
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 ${
                        readOnly || saving ? "pointer-events-none opacity-50" : ""
                      }`}
                    >
                      <Upload className="size-3.5" />
                      Upload photo
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          if (
                            ![
                              "image/png",
                              "image/jpeg",
                              "image/jpg",
                              "image/webp",
                              "image/gif",
                            ].includes(file.type)
                          ) {
                            setError(
                              "Photo must be a PNG, JPEG, WebP, or GIF image.",
                            );
                            return;
                          }
                          if (file.size > 2 * 1024 * 1024) {
                            setError("Photo must be 2 MB or smaller.");
                            return;
                          }
                          setError(null);
                          setAvatarFile(file);
                          setRemoveAvatar(false);
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === "string") {
                              setAvatarPreview(reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    {avatarPreview && !readOnly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2.5 text-xs text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          setAvatarFile(null);
                          setAvatarPreview(null);
                          setRemoveAvatar(true);
                        }}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    PNG, JPEG, WebP, or GIF up to 2 MB.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_136px]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="cust-name">Full Name</Label>
                  <Input
                    id="cust-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahim Uddin"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Segment</Label>
                  <Select
                    value={customerType}
                    onValueChange={(v) =>
                      setCustomerType(
                        v === "wholesale" || v === "vip" ? v : "retail",
                      )
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {customerType === "wholesale"
                          ? "Wholesale"
                          : customerType === "vip"
                            ? "VIP"
                            : "Retail"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="retail">Retail</SelectItem>
                      <SelectItem value="wholesale">Wholesale</SelectItem>
                      <SelectItem value="vip">VIP</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="cust-phone">Phone Number</Label>
                  <Input
                    id="cust-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="cust-email">Email</Label>
                  <Input
                    id="cust-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="cust-code">Customer Code</Label>
                  <div className="flex gap-1.5">
                    <Input
                      id="cust-code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="CUS-0001"
                    />
                    <Button
                      type="button"
                      size="icon-lg"
                      variant="outline"
                      title="Generate Code"
                      onClick={() => setCode(generateCustomerCode())}
                    >
                      <Sparkles className="size-4" />
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Status</Label>
                  <Select
                    value={status}
                    onValueChange={(v) =>
                      setStatus(
                        v === "blocked" || v === "inactive" ? v : "active",
                      )
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {status === "blocked"
                          ? "Blocked"
                          : status === "inactive"
                            ? "Inactive"
                            : "Active"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="blocked">Blocked</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="cust-city">City / Area</Label>
                  <Input
                    id="cust-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Dhaka, Chattogram..."
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Home Branch</Label>
                  <Select
                    value={branchId}
                    onValueChange={(v) => setBranchId(v ?? "none")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {branchId === "none"
                          ? "All Branches"
                          : (branches.find((b) => String(b.id) === branchId)
                              ?.name ?? "All Branches")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">All Branches</SelectItem>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cust-address">Street Address</Label>
                <Textarea
                  id="cust-address"
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House, road, block, or delivery instructions..."
                />
              </div>

              <div className="flex flex-col gap-4 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setShowMore((p) => !p)}
                  className="flex items-center justify-between text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <span>
                    More details (Company, Tax ID, Credit Limit, Tags, Notes)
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
                        <Label htmlFor="cust-company">Company / Business</Label>
                        <Input
                          id="cust-company"
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                          placeholder="Optional"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="cust-tax">Tax / VAT ID</Label>
                        <Input
                          id="cust-tax"
                          value={taxId}
                          onChange={(e) => setTaxId(e.target.value)}
                          placeholder="Optional"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="cust-limit">
                          Credit Limit ({currency})
                        </Label>
                        <Input
                          id="cust-limit"
                          type="number"
                          step="0.01"
                          min="0"
                          value={creditLimit}
                          onChange={(e) => setCreditLimit(e.target.value)}
                          placeholder="0 = no limit"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="cust-tags">Tags</Label>
                        <Input
                          id="cust-tags"
                          value={tagsText}
                          onChange={(e) => setTagsText(e.target.value)}
                          placeholder="repeat, corporate"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="cust-note">Internal Note</Label>
                      <Textarea
                        id="cust-note"
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Preferences, delivery notes, or credit agreements..."
                      />
                    </div>
                  </div>
                )}
              </div>
            </fieldset>
          </ScrollArea>

          <div className="flex shrink-0 flex-row items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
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
                {isEditing ? "Save Changes" : "Add Customer"}
              </Button>
            )}
          </div>
        </form>
  );
}
