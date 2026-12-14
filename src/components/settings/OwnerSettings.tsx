import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  Building2,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import {
  updateOrganization,
  updateOrganizationSchema,
  type WorkspaceOrg,
} from "@/lib/workspace";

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
  const [email, setEmail] = useState(org.email ?? "");
  const [phone, setPhone] = useState(org.phone ?? "");
  const [address, setAddress] = useState(org.address ?? "");
  const [currency, setCurrency] = useState(org.currency || "USD");
  const [timezone, setTimezone] = useState(org.timezone || "UTC");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(org.name);
    setEmail(org.email ?? "");
    setPhone(org.phone ?? "");
    setAddress(org.address ?? "");
    setCurrency(org.currency || "USD");
    setTimezone(org.timezone || "UTC");
  }, [
    org.id,
    org.name,
    org.email,
    org.phone,
    org.address,
    org.currency,
    org.timezone,
  ]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      updateOrganizationSchema.parse({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        currency: currency.trim(),
        timezone: timezone.trim(),
      });
      await updateOrganization(userId, {
        organizationId: org.id,
        name,
        email,
        phone,
        address,
        currency,
        timezone,
      });
      if (onSaved) {
        await onSaved();
      }
      setSavedMsg("Organization settings updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-5">
      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-4 text-muted-foreground" />
            General Information
          </CardTitle>
          <CardDescription>
            Business identity, contact details, and regional defaults.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-org-name">Organization name</Label>
            <Input
              id="settings-org-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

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
                placeholder="+8801..."
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-org-address">Address</Label>
            <Input
              id="settings-org-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, City, Country"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="BDT">BDT</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="GBP">GBP</SelectItem>
                  <SelectItem value="INR">INR</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-org-tz">Timezone</Label>
              <Input
                id="settings-org-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t py-3">
          <Button type="submit" disabled={saving}>
            {saving && (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            )}
            Save Changes
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
