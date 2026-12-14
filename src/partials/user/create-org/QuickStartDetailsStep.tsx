import type { ChangeEvent } from "react";
import { Building2, Globe, MapPin, Trash2, Upload } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

const ALLOWED_LOGO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export type QuickStartDetailsValues = {
  email: string;
  phone: string;
  address: string;
  city: string;
  country: string;
  currency: string;
  timezone: string;
};

type QuickStartDetailsStepProps = {
  orgName: string;
  logoPreview: string | undefined;
  onSelectLogo: (file: File, previewUrl: string) => void;
  onRemoveLogo: () => void;
  onError: (message: string | null) => void;
  values: QuickStartDetailsValues;
  onChange: <K extends keyof QuickStartDetailsValues>(
    field: K,
    value: QuickStartDetailsValues[K],
  ) => void;
};

export function QuickStartDetailsStep({
  orgName,
  logoPreview,
  onSelectLogo,
  onRemoveLogo,
  onError,
  values,
  onChange,
}: QuickStartDetailsStepProps) {
  const handleLogoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    onError(null);

    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      onError("Logo must be a PNG, JPEG, WebP, or SVG image.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      onError("Logo image must be 2 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onSelectLogo(file, reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="size-4 text-muted-foreground" />
            Business &amp; Contact Details
          </CardTitle>
          <CardDescription>
            Add your organization logo and primary contact information for
            invoices and receipts.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar className="size-16 shrink-0 rounded-lg after:hidden">
              {logoPreview && (
                <AvatarImage
                  src={logoPreview}
                  alt={orgName}
                  className="rounded-lg"
                />
              )}
              <AvatarFallback className="rounded-lg bg-transparent">
                <Building2 className="size-7 text-muted-foreground" />
              </AvatarFallback>
            </Avatar>

            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Label
                  htmlFor="qs-org-logo-upload"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted"
                >
                  <Upload className="size-3.5" />
                  {logoPreview ? "Change logo" : "Upload logo"}
                </Label>
                <input
                  id="qs-org-logo-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                {logoPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onRemoveLogo}
                  >
                    <Trash2 data-icon="inline-start" />
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                PNG, JPG, WebP, or SVG up to 2 MB.
              </p>
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="qs-org-email">Business email</Label>
                <Input
                  id="qs-org-email"
                  type="email"
                  placeholder="hello@business.com"
                  value={values.email}
                  onChange={(e) => onChange("email", e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="qs-org-phone">Business phone</Label>
                <Input
                  id="qs-org-phone"
                  placeholder="+8801..."
                  value={values.phone}
                  onChange={(e) => onChange("phone", e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="qs-org-address">Street address</Label>
              <Input
                id="qs-org-address"
                placeholder="House 12, Road 4, Dhanmondi"
                value={values.address}
                onChange={(e) => onChange("address", e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="qs-org-city">City</Label>
                <Input
                  id="qs-org-city"
                  placeholder="Dhaka"
                  value={values.city}
                  onChange={(e) => onChange("city", e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="qs-org-country">Country</Label>
                <Input
                  id="qs-org-country"
                  placeholder="Bangladesh"
                  value={values.country}
                  onChange={(e) => onChange("country", e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="size-4 text-muted-foreground" />
            Regional Defaults
          </CardTitle>
          <CardDescription>
            Currency and timezone used across your workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Currency</Label>
              <Select
                value={values.currency}
                onValueChange={(v) => v && onChange("currency", v)}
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
              <Label htmlFor="qs-org-tz">Timezone</Label>
              <Input
                id="qs-org-tz"
                placeholder="UTC"
                value={values.timezone}
                onChange={(e) => onChange("timezone", e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
