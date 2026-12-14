import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2,
  Loader2,
  MapPin,
  Upload,
  User as UserIcon,
} from "lucide-react";
import { refresh } from "xanix";
import { useSync } from "xansync";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Auth } from "@/auth/session";
import { resolveMediaUrl } from "@/lib/utils";
import { UserModel, UserProfileModel } from "../../../xansql/main";

const profileSchema = xv.object({
  name: xv.string().min(1),
  phone: xv.string().optional(),
  firstName: xv.string().optional(),
  lastName: xv.string().optional(),
  designation: xv.string().optional(),
  bio: xv.string().optional(),
  address: xv.string().optional(),
  city: xv.string().optional(),
  state: xv.string().optional(),
  postalCode: xv.string().optional(),
  country: xv.string().optional(),
  locale: xv.string().min(1),
  timezone: xv.string().min(1),
});

const ALLOWED_AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function getInitials(name?: string | null): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export default function AccountProfilePage() {
  const sessionUser = Auth.data()!;

  const { data, isLoading, reload } = useSync(async () => {
    const [userRow, profileRow] = await Promise.all([
      UserModel.findById(sessionUser.id),
      UserProfileModel.findOne({ where: { user: sessionUser.id } }),
    ]);
    return { userRow, profileRow };
  }, [sessionUser.id]);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(
    () => resolveMediaUrl(sessionUser.avatar),
  );
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const [name, setName] = useState(sessionUser.name ?? "");
  const [phone, setPhone] = useState(sessionUser.phone ?? "");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [designation, setDesignation] = useState("");
  const [bio, setBio] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("");
  const [locale, setLocale] = useState("en");
  const [timezone, setTimezone] = useState("UTC");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    const { userRow, profileRow } = data;
    if (userRow) {
      setName(userRow.name ?? "");
      setPhone(userRow.phone ?? "");
      if (!avatarFile && !removeAvatar) {
        setAvatarPreview(
          typeof userRow.avatar === "string"
            ? resolveMediaUrl(userRow.avatar)
            : undefined,
        );
      }
    }
    if (profileRow) {
      setFirstName(profileRow.firstName ?? "");
      setLastName(profileRow.lastName ?? "");
      setDesignation(profileRow.designation ?? "");
      setBio(profileRow.bio ?? "");
      setAddress(profileRow.address ?? "");
      setCity(profileRow.city ?? "");
      setStateName(profileRow.state ?? "");
      setPostalCode(profileRow.postalCode ?? "");
      setCountry(profileRow.country ?? "");
      setLocale(profileRow.locale ?? "en");
      setTimezone(profileRow.timezone ?? "UTC");
    }
  }, [data]);

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setError("Avatar must be a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setError("Avatar image must be 2 MB or smaller.");
      return;
    }
    setAvatarFile(file);
    setRemoveAvatar(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatarPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(undefined);
    setRemoveAvatar(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const parsed = profileSchema.parse({
        name: name.trim(),
        phone: phone.trim() || undefined,
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        designation: designation.trim() || undefined,
        bio: bio.trim() || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        state: stateName.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
        country: country.trim() || undefined,
        locale: (locale || "en").trim(),
        timezone: (timezone || "UTC").trim(),
      })!;

      await UserModel.update({
        where: { id: sessionUser.id },
        data: {
          name: parsed.name,
          phone: parsed.phone ?? null,
          ...(avatarFile
            ? { avatar: avatarFile }
            : removeAvatar
              ? { avatar: null }
              : {}),
        },
      });
      setAvatarFile(null);
      setRemoveAvatar(false);

      const profilePayload = {
        firstName: parsed.firstName ?? null,
        lastName: parsed.lastName ?? null,
        designation: parsed.designation ?? null,
        bio: parsed.bio ?? null,
        address: parsed.address ?? null,
        city: parsed.city ?? null,
        state: parsed.state ?? null,
        postalCode: parsed.postalCode ?? null,
        country: parsed.country ?? null,
        locale: parsed.locale,
        timezone: parsed.timezone,
      };

      if (data?.profileRow?.id) {
        await UserProfileModel.update({
          where: { id: data.profileRow.id },
          data: profilePayload,
        });
      } else {
        await UserProfileModel.create({
          data: {
            user: sessionUser.id,
            ...profilePayload,
          },
        });
      }

      await reload();
      refresh();
      setSavedMsg("Profile details updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save profile details",
      );
    } finally {
      setSaving(false);
    }
  };

  if (isLoading && !data) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Profile &amp; Account
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your personal information, avatar, and regional preferences.
          </p>
        </div>
        <Card className="shadow-none">
          <CardHeader>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} className="h-10 w-full rounded-md" />
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Profile &amp; Account
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your personal information, avatar, and regional preferences.
        </p>
      </div>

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
            <UserIcon className="size-4 text-muted-foreground" />
            Personal Information
          </CardTitle>
          <CardDescription>
            Update your display name, contact phone, and role title.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar className="size-16 border">
              {avatarPreview && (
                <AvatarImage src={avatarPreview} alt={name || "Avatar"} />
              )}
              <AvatarFallback className="text-base font-semibold">
                {getInitials(name || sessionUser.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="acc-avatar-upload"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 text-sm font-medium hover:bg-muted"
                >
                  <Upload className="size-3.5" />
                  Upload photo
                </Label>
                <input
                  id="acc-avatar-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleAvatarFile}
                  className="hidden"
                />
                {avatarPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveAvatar}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                PNG, JPEG, WebP, or GIF up to 2 MB. Click Save Changes to apply.
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-name">Display name</Label>
              <Input
                id="acc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-email">Email</Label>
              <Input
                id="acc-email"
                value={data?.userRow?.email ?? sessionUser.email ?? ""}
                disabled
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-first">First name</Label>
              <Input
                id="acc-first"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-last">Last name</Label>
              <Input
                id="acc-last"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-phone">Phone</Label>
              <Input
                id="acc-phone"
                type="tel"
                placeholder="+8801..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-designation">Designation</Label>
              <Input
                id="acc-designation"
                placeholder="e.g. Founder, Operations Lead"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="acc-bio">Bio</Label>
            <Textarea
              id="acc-bio"
              rows={2}
              placeholder="Short note about yourself..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="size-4 text-muted-foreground" />
            Address &amp; Regional
          </CardTitle>
          <CardDescription>
            Your default address, language locale, and timezone.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="acc-address">Street address</Label>
            <Input
              id="acc-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-city">City</Label>
              <Input
                id="acc-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-state">State / Division</Label>
              <Input
                id="acc-state"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-postal">Postal code</Label>
              <Input
                id="acc-postal"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-country">Country</Label>
              <Input
                id="acc-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-locale">Locale</Label>
              <Input
                id="acc-locale"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-tz">Timezone</Label>
              <Input
                id="acc-tz"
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
