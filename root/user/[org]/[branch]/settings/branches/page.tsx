import { useState } from "react";
import {
  AlertCircleIcon,
  ArrowUpRight,
  CheckCircle2,
  GitBranch,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Star,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateBranchDialog } from "@/partials/user/layout/CreateBranchDialog";
import { Auth } from "@/auth/session";
import { useUserBranchWorkspace } from "@/hooks";
import { normalizeBranchCode, orgBranchHref } from "@/lib/utils";
import { BranchModel } from "../../../../../../xansql/main";

type BranchRow = {
  id: number;
  name: string;
  code: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  timezone: string;
  isMain: boolean;
  status: "active" | "inactive";
};

const editBranchSchema = xv.object({
  name: xv.string().min(1),
  code: xv.string().min(1).max(40),
  timezone: xv.string().min(1),
  status: xv.enum(["active", "inactive"] as const),
});

export default function OrganizationBranchesSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<BranchRow | null>(null);

  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editTimezone, setEditTimezone] = useState("UTC");
  const [editStatus, setEditStatus] = useState<"active" | "inactive">("active");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  const {
    data: branches,
    isLoading: branchesLoading,
    reload: reloadBranches,
  } = useSync(
    async (): Promise<BranchRow[]> => {
      if (!orgId) return [];
      const rows = await BranchModel.find({
        where: { organization: orgId },
        order: { isMain: "desc", id: "asc" },
      });
      return (rows as any[]).map((b) => ({
        id: Number(b.id),
        name: String(b.name),
        code: String(b.code),
        email: b.email ?? null,
        phone: b.phone ?? null,
        address: b.address ?? null,
        city: b.city ?? null,
        country: b.country ?? null,
        timezone: String(b.timezone || "UTC"),
        isMain: Boolean(b.isMain),
        status: b.status === "inactive" ? "inactive" : "active",
      }));
    },
    [orgId],
  );

  if (!workspace) return null;
  const { org, branch: activeBranch, reloadWorkspace } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can manage branches.
        </AlertDescription>
      </Alert>
    );
  }

  const openEdit = (b: BranchRow) => {
    setEditing(b);
    setEditName(b.name);
    setEditCode(b.code);
    setEditEmail(b.email ?? "");
    setEditPhone(b.phone ?? "");
    setEditAddress(b.address ?? "");
    setEditCity(b.city ?? "");
    setEditTimezone(b.timezone);
    setEditStatus(b.status);
    setError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const parsed = editBranchSchema.parse({
        name: editName.trim(),
        code: normalizeBranchCode(editCode),
        timezone: editTimezone.trim(),
        status: editStatus,
      })!;

      await BranchModel.update({
        where: { id: editing.id },
        data: {
          name: parsed.name,
          code: parsed.code,
          email: editEmail.trim() || null,
          phone: editPhone.trim() || null,
          address: editAddress.trim() || null,
          city: editCity.trim() || null,
          timezone: parsed.timezone,
          status: editing.isMain ? "active" : parsed.status,
        },
      });

      setEditing(null);
      await Promise.all([reloadBranches(), reloadWorkspace()]);
      setSavedMsg("Branch details updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update branch");
    } finally {
      setSaving(false);
    }
  };

  const handleSetMain = async (target: BranchRow) => {
    if (target.isMain) return;
    setError(null);
    setSavedMsg(null);
    try {
      await BranchModel.update({
        where: { organization: org.id, isMain: true },
        data: { isMain: false },
      });
      await BranchModel.update({
        where: { id: target.id },
        data: { isMain: true, status: "active" },
      });
      await Promise.all([reloadBranches(), reloadWorkspace()]);
      setSavedMsg(`${target.name} is now the main branch.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update main branch",
      );
    }
  };

  const list = branches ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">
            Branches ({list.length})
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage store, office, or warehouse locations for {org.name}.
          </p>
        </div>

        <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus data-icon="inline-start" />
          New Branch
        </Button>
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

      {branchesLoading ? (
        <div className="flex flex-col gap-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 rounded-lg border bg-card p-4"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-lg" />
                <div className="flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <Skeleton className="h-8 w-20 rounded-md" />
            </div>
          ))}
        </div>
      ) : (
        <ItemGroup>
        {list.map((b) => {
          const isCurrent = b.id === activeBranch.id;
          return (
            <Item key={b.id} variant="outline" className="bg-card">
              <ItemMedia
                variant="icon"
                className="size-10 rounded-lg border bg-muted"
              >
                <GitBranch />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="flex flex-wrap items-center gap-2">
                  <span>{b.name}</span>
                  <Badge variant="outline" className="font-mono">
                    {b.code}
                  </Badge>
                  {b.isMain && <Badge variant="secondary">Main</Badge>}
                  {isCurrent && <Badge variant="default">Current</Badge>}
                  {b.status === "inactive" && (
                    <Badge variant="destructive">Inactive</Badge>
                  )}
                </ItemTitle>
                <ItemDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>{b.timezone}</span>
                  {(b.city || b.address) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3" />
                      {[b.address, b.city].filter(Boolean).join(", ")}
                    </span>
                  )}
                  {b.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="size-3" />
                      {b.phone}
                    </span>
                  )}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                {!b.isMain && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleSetMain(b)}
                  >
                    <Star data-icon="inline-start" />
                    Set Main
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${b.name}`}
                  onClick={() => openEdit(b)}
                >
                  <Pencil />
                </Button>
                {b.status === "active" && !isCurrent && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      navigate(`${orgBranchHref(org.slug, b.code)}/settings/branches`)
                    }
                  >
                    Switch
                    <ArrowUpRight data-icon="inline-end" />
                  </Button>
                )}
              </ItemActions>
            </Item>
          );
        })}
        </ItemGroup>
      )}

      <CreateBranchDialog
        userId={user.id}
        organizationId={org.id}
        organizationName={org.name}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={async () => {
          await Promise.all([reloadBranches(), reloadWorkspace()]);
          setSavedMsg("New branch created.");
        }}
      />

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="sm:max-w-md shadow-none">
          <DialogHeader>
            <DialogTitle>Edit Branch</DialogTitle>
            <DialogDescription>
              Update contact details, code, or status for {editing?.name}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEdit} className="flex flex-col gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-branch-name">Branch name</Label>
                <Input
                  id="edit-branch-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-branch-code">Branch code</Label>
                <Input
                  id="edit-branch-code"
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-branch-phone">Phone</Label>
                <Input
                  id="edit-branch-phone"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-branch-email">Email</Label>
                <Input
                  id="edit-branch-email"
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-branch-address">Address</Label>
                <Input
                  id="edit-branch-address"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-branch-city">City</Label>
                <Input
                  id="edit-branch-city"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-branch-tz">Timezone</Label>
                <Input
                  id="edit-branch-tz"
                  value={editTimezone}
                  onChange={(e) => setEditTimezone(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Status</Label>
                <Select
                  value={editStatus}
                  disabled={editing?.isMain}
                  onValueChange={(v) =>
                    setEditStatus(v === "inactive" ? "inactive" : "active")
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="shadow-none">
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && (
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                )}
                Save Branch
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
