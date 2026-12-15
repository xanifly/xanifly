import { useState } from "react";
import {
  AlertCircleIcon,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  GitBranch,
  Loader2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Search,
  Star,
  Trash2,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreateBranchDialog } from "@/partials/user/layout/CreateBranchDialog";
import { BranchesTableSkeleton } from "@/skeleton/user/settings/BranchesSettingsSkeleton";
import { Auth } from "@/auth/session";
import { useUserBranchWorkspace } from "@/hooks";
import { orgBranchHref } from "@/lib/utils";
import { BranchModel } from "../../../../../../xansql/main";

type BranchRow = {
  id: number;
  bid: string;
  name: string;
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
  timezone: xv.string().min(1),
  status: xv.enum(["active", "inactive"] as const),
});

export default function OrganizationBranchesSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<BranchRow | null>(null);
  const [deleting, setDeleting] = useState<BranchRow | null>(null);

  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editTimezone, setEditTimezone] = useState("UTC");
  const [editStatus, setEditStatus] = useState<"active" | "inactive">("active");
  const [searchQuery, setSearchQuery] = useState("");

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
        bid: String(b.bid),
        name: String(b.name),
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
        timezone: editTimezone.trim(),
        status: editStatus,
      })!;

      await BranchModel.update({
        where: { id: editing.id },
        data: {
          name: parsed.name,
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
    if (target.status !== "active") {
      setError("Activate this branch before setting it as main.");
      return;
    }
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

  const handleToggleStatus = async (target: BranchRow) => {
    if (target.isMain) {
      setError("Main branch cannot be deactivated.");
      return;
    }
    setError(null);
    setSavedMsg(null);
    const nextStatus = target.status === "active" ? "inactive" : "active";
    try {
      await BranchModel.update({
        where: { id: target.id },
        data: { status: nextStatus },
      });
      await Promise.all([reloadBranches(), reloadWorkspace()]);
      if (nextStatus === "inactive" && target.id === activeBranch.id) {
        const fallback =
          list.find((b) => b.isMain) ??
          list.find((b) => b.id !== target.id && b.status === "active");
        if (fallback) {
          navigate(`${orgBranchHref(org.oid, fallback.bid)}/settings/branches`);
        }
      }
      setSavedMsg(
        `${target.name} is now ${nextStatus === "active" ? "active" : "inactive"}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update branch status",
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting || deleting.isMain) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const target = deleting;
      await BranchModel.delete({ where: { id: target.id } });
      setDeleting(null);
      await Promise.all([reloadBranches(), reloadWorkspace()]);
      if (target.id === activeBranch.id) {
        const fallback =
          list.find((b) => b.isMain) ??
          list.find((b) => b.id !== target.id && b.status === "active");
        if (fallback) {
          navigate(`${orgBranchHref(org.oid, fallback.bid)}/settings/branches`);
        }
      }
      setSavedMsg(`${target.name} deleted.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete branch");
    } finally {
      setSaving(false);
    }
  };

  const list = branches ?? [];
  const needle = searchQuery.trim().toLowerCase();
  const filteredBranches = list.filter((b) => {
    if (!needle) return true;
    return (
      b.name.toLowerCase().includes(needle) ||
      b.bid.toLowerCase().includes(needle) ||
      (b.city ?? "").toLowerCase().includes(needle) ||
      (b.address ?? "").toLowerCase().includes(needle) ||
      (b.phone ?? "").toLowerCase().includes(needle)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Branches</h2>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search branches..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-card pl-8"
          />
        </div>
        <div className="text-xs text-muted-foreground">
          {list.length} {list.length === 1 ? "branch" : "branches"}
        </div>
      </div>

      {branchesLoading ? (
        <BranchesTableSkeleton />
      ) : filteredBranches.length === 0 ? (
        <Empty className="border bg-card py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              {needle ? <Search /> : <GitBranch />}
            </EmptyMedia>
            <EmptyTitle>
              {needle ? "No matching branches" : "No branches yet"}
            </EmptyTitle>
            <EmptyDescription>
              {needle
                ? `No branches matched "${searchQuery.trim()}".`
                : `Create your first branch for ${org.name}.`}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table className="[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4">
            <TableHeader>
              <TableRow>
                <TableHead>Branch</TableHead>
                <TableHead>Contact &amp; Location</TableHead>
                <TableHead>Timezone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredBranches.map((b) => {
                const isCurrent = b.id === activeBranch.id;
                const locationText = [b.address, b.city]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium">{b.name}</span>
                          {b.isMain && <Badge variant="secondary">Main</Badge>}
                          {isCurrent && <Badge variant="default">Current</Badge>}
                        </div>
                        <span className="font-mono text-xs text-muted-foreground">
                          {b.bid}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {locationText || b.phone ? (
                        <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                          {locationText && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3 shrink-0" />
                              {locationText}
                            </span>
                          )}
                          {b.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="size-3 shrink-0" />
                              {b.phone}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {b.timezone}
                    </TableCell>
                    <TableCell>
                      {b.status === "inactive" ? (
                        <Badge variant="destructive">Inactive</Badge>
                      ) : (
                        <Badge variant="secondary">Active</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Actions for ${b.name}`}
                            />
                          }
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="w-44 shadow-none"
                        >
                          <DropdownMenuItem
                            disabled={b.status !== "active" || isCurrent}
                            onClick={() =>
                              navigate(
                                `${orgBranchHref(org.oid, b.bid)}/settings/branches`,
                              )
                            }
                          >
                            <ArrowUpRight />
                            Switch
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={b.isMain || b.status !== "active"}
                            onClick={() => handleSetMain(b)}
                          >
                            <Star />
                            Set Main
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEdit(b)}>
                            <Pencil />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            disabled={b.isMain}
                            onClick={() => handleToggleStatus(b)}
                          >
                            {b.status === "active" ? <Ban /> : <CheckCircle2 />}
                            {b.status === "active" ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={b.isMain}
                            onClick={() => {
                              setError(null);
                              setSavedMsg(null);
                              setDeleting(b);
                            }}
                          >
                            <Trash2 />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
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

      <Sheet
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open && !saving) setEditing(null);
        }}
      >
        <SheetContent side="right" className="w-full p-0 sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle>Edit Branch</SheetTitle>
            <SheetDescription>
              Update contact details or status for {editing?.name}.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleSaveEdit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <ScrollArea className="min-h-0 flex-1">
              <div className="flex flex-col gap-4 p-6">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="edit-branch-name">Branch name</Label>
                  <Input
                    id="edit-branch-name"
                    className="w-full"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="edit-branch-phone">Phone</Label>
                  <Input
                    id="edit-branch-phone"
                    className="w-full"
                    placeholder="+8801..."
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="edit-branch-email">Email</Label>
                  <Input
                    id="edit-branch-email"
                    type="email"
                    className="w-full"
                    placeholder="branch@company.com"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="edit-branch-address">Address</Label>
                  <Input
                    id="edit-branch-address"
                    className="w-full"
                    placeholder="Street address"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="edit-branch-city">City</Label>
                  <Input
                    id="edit-branch-city"
                    className="w-full"
                    placeholder="Dhaka"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="edit-branch-tz">Timezone</Label>
                  <Input
                    id="edit-branch-tz"
                    className="w-full"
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
                      <SelectValue>
                        {editStatus === "inactive" ? "Inactive" : "Active"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </ScrollArea>

            <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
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
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open && !saving) setDeleting(null);
        }}
      >
        <DialogContent className="sm:max-w-md shadow-none">
          <DialogHeader>
            <DialogTitle>Delete {deleting?.name}?</DialogTitle>
            <DialogDescription>
              This action will permanently remove this branch and any branch-specific data. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setDeleting(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={handleConfirmDelete}
            >
              {saving && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Delete Branch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
