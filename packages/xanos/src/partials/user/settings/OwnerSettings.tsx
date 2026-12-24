import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  AlertTriangle,
  Building2,
  Globe,
  Loader2,
  MapPin,
  Receipt,
  Trash2,
  Upload,
} from "lucide-react";
import { navigate } from "xanix";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getSolutionDefinition } from "@/config/solutions";
import type { WorkspaceOrg } from "@/hooks";
import { OrganizationModel } from "xanos/db";

const ALLOWED_LOGO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

const updateOrganizationSchema = xv.object({
  name: xv.string().min(1),
  email: xv.string().optional(),
  phone: xv.string().optional(),
  address: xv.string().optional(),
  country: xv.string().optional(),
  currency: xv.string().min(1),
  timezone: xv.string().min(1),
});

export function OwnerSettings({
  userId,
  org,
  onSaved,
}: {
  userId: number;
  org: WorkspaceOrg;
  onSaved?: () => void | Promise<void>;
}) {
  const [name, setName] = useState(org.name);
  const [tagline, setTagline] = useState(org.tagline ?? "");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | undefined>(
    org.logo ?? undefined,
  );
  const [removeLogo, setRemoveLogo] = useState(false);
  const [email, setEmail] = useState(org.email ?? "");
  const [phone, setPhone] = useState(org.phone ?? "");
  const [website, setWebsite] = useState(org.website ?? "");
  const [address, setAddress] = useState(org.address ?? "");
  const [city, setCity] = useState(org.city ?? "");
  const [postalCode, setPostalCode] = useState(org.postalCode ?? "");
  const [country, setCountry] = useState(org.country ?? "");
  const [currency, setCurrency] = useState(org.currency || "USD");
  const [timezone, setTimezone] = useState(org.timezone || "UTC");
  const [dateFormat, setDateFormat] = useState(org.dateFormat || "DD/MM/YYYY");
  const [taxId, setTaxId] = useState(org.taxId ?? "");
  const [taxRate, setTaxRate] = useState(String(org.taxRate ?? 0));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmOid, setConfirmOid] = useState("");

  useEffect(() => {
    setName(org.name);
    if (!logoFile && !removeLogo) {
      setLogoPreview(org.logo ?? undefined);
    }
    setEmail(org.email ?? "");
    setPhone(org.phone ?? "");
    setTagline(org.tagline ?? "");
    setWebsite(org.website ?? "");
    setAddress(org.address ?? "");
    setCity(org.city ?? "");
    setPostalCode(org.postalCode ?? "");
    setCountry(org.country ?? "");
    setCurrency(org.currency || "USD");
    setTimezone(org.timezone || "UTC");
    setDateFormat(org.dateFormat || "DD/MM/YYYY");
    setTaxId(org.taxId ?? "");
    setTaxRate(String(org.taxRate ?? 0));
  }, [
    org.id,
    org.name,
    org.tagline,
    org.logo,
    org.email,
    org.phone,
    org.website,
    org.address,
    org.city,
    org.postalCode,
    org.country,
    org.currency,
    org.timezone,
    org.dateFormat,
    org.taxId,
    org.taxRate,
  ]);

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      setError("Logo must be a PNG, JPEG, WebP, or SVG image.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError("Logo image must be 2 MB or smaller.");
      return;
    }
    setLogoFile(file);
    setRemoveLogo(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(undefined);
    setRemoveLogo(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const parsed = updateOrganizationSchema.parse({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        country: country.trim() || undefined,
        currency: currency.trim(),
        timezone: timezone.trim(),
      })!;

      await OrganizationModel.update({
        where: { id: org.id },
        data: {
          name: parsed.name,
          tagline: tagline.trim() || null,
          email: parsed.email ?? null,
          phone: parsed.phone ?? null,
          website: website.trim() || null,
          address: parsed.address ?? null,
          city: city.trim() || null,
          postalCode: postalCode.trim() || null,
          country: parsed.country ?? null,
          currency: parsed.currency,
          timezone: parsed.timezone,
          dateFormat: dateFormat.trim() || "DD/MM/YYYY",
          taxId: taxId.trim() || null,
          taxRate: Number(taxRate) || 0,
          ...(logoFile
            ? { logo: logoFile }
            : removeLogo
              ? { logo: null }
              : {}),
        },
      });
      setLogoFile(null);
      setRemoveLogo(false);

      if (onSaved) {
        await onSaved();
      }
      toast.add({
        title: "Organization settings updated.",
        type: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-6">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-semibold tracking-tight">General</h2>
        <p className="text-sm text-muted-foreground">
          Manage profile, contact details, and regional defaults for {org.name}.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Identity & Logo */}
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-4 text-muted-foreground" />
            Organization Profile
          </CardTitle>
          <CardDescription>
            Public brand identity, logo, and organization ID.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar className="size-16 border">
              {logoPreview && <AvatarImage src={logoPreview} alt={name} />}
              <AvatarFallback className="bg-transparent">
                <Building2 className="size-6 text-muted-foreground" />
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Label
                  htmlFor="org-logo-upload"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted"
                >
                  <Upload className="size-3.5" />
                  Upload logo
                </Label>
                <input
                  id="org-logo-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoFile}
                  className="hidden"
                />
                {logoPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveLogo}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                PNG, JPG, WebP or SVG up to 2MB. Square ratio recommended.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-name">Organization name</Label>
              <Input
                id="settings-org-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-business-type">Business type</Label>
              <Input
                id="settings-org-business-type"
                value={
                  getSolutionDefinition(org.businessType)?.label ??
                  org.businessType
                }
                readOnly
                className="bg-muted/50 text-muted-foreground"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-oid">Organization ID</Label>
              <Input
                id="settings-org-oid"
                value={org.oid}
                readOnly
                className="bg-muted/50 font-mono text-muted-foreground"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-org-tagline">
              Tagline / description (optional)
            </Label>
            <Textarea
              id="settings-org-tagline"
              rows={2}
              placeholder="Briefly describe what your business does..."
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Contact & Location */}
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="size-4 text-muted-foreground" />
            Contact &amp; Address
          </CardTitle>
          <CardDescription>
            Appears on invoices, receipts, and customer notifications.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-email">Business email</Label>
              <Input
                id="settings-org-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hello@business.com"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-phone">Business phone</Label>
              <Input
                id="settings-org-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 019 2834"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-org-website">Website (optional)</Label>
            <Input
              id="settings-org-website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://yourbusiness.com"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-org-address">Street address</Label>
            <Input
              id="settings-org-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="123 Market Street, Suite 400"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-city">City</Label>
              <Input
                id="settings-org-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="New York"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-postal">Postal code</Label>
              <Input
                id="settings-org-postal"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="10001"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-country">Country</Label>
              <Input
                id="settings-org-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="United States"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Regional & Tax */}
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-4 text-muted-foreground" />
            Regional &amp; Tax Defaults
          </CardTitle>
          <CardDescription>
            Currency formatting, timezone, date display, and tax registration.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label>Currency</Label>
              <Select
                value={currency}
                onValueChange={(v) => v && setCurrency(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="shadow-none">
                  <SelectItem value="USD">USD — US Dollar</SelectItem>
                  <SelectItem value="BDT">BDT — Bangladeshi Taka</SelectItem>
                  <SelectItem value="EUR">EUR — Euro</SelectItem>
                  <SelectItem value="GBP">GBP — British Pound</SelectItem>
                  <SelectItem value="INR">INR — Indian Rupee</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-tz">Timezone</Label>
              <Input
                id="settings-org-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="UTC"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Date format</Label>
              <Select
                value={dateFormat}
                onValueChange={(v) => v && setDateFormat(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="shadow-none">
                  <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                  <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                  <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-tax-id" className="flex items-center gap-1.5">
                <Receipt className="size-3.5 text-muted-foreground" />
                Tax / VAT / BIN Registration ID
              </Label>
              <Input
                id="settings-tax-id"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="e.g. BIN-001234567"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-tax-rate">Default Tax Rate (%)</Label>
              <Input
                id="settings-tax-rate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t">
          <Button type="submit" disabled={saving}>
            {saving && (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            )}
            Save Changes
          </Button>
        </CardFooter>
      </Card>

      {/* Danger Zone */}
      <Card className="border-destructive/40 shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="size-4" />
            Danger Zone
          </CardTitle>
          <CardDescription>
            Irreversible actions affecting this organization and all branches.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">Delete this organization</span>
            <p className="text-xs text-muted-foreground">
              Permanently remove branches, team memberships, and installed apps.
            </p>
          </div>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 data-icon="inline-start" />
            Delete Organization
          </Button>
        </CardContent>
      </Card>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-md shadow-none">
          <DialogHeader>
            <DialogTitle>Delete {org.name}?</DialogTitle>
            <DialogDescription>
              Type <strong>{org.oid}</strong> to confirm deleting this
              organization. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirm-delete-oid">Organization ID</Label>
            <Input
              id="confirm-delete-oid"
              value={confirmOid}
              onChange={(e) => setConfirmOid(e.target.value)}
              placeholder={org.oid}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={confirmOid.trim() !== org.oid}
              onClick={() => {
                setDeleteOpen(false);
                navigate("/");
              }}
            >
              Confirm Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
