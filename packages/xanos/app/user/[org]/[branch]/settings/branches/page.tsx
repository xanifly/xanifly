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
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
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
import { toast } from "@/components/ui/toast";
import { Auth } from "@/auth/session";
import { useUserBranchWorkspace } from "@/hooks";
import { orgBranchHref } from "@/lib/utils";
import { BranchModel } from "xanos/db";

type BranchRow = {
  id: number;
  bid: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  state: string | null;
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
  const [editState, setEditState] = useState("");
  const [editTimezone, setEditTimezone] = useState("UTC");
  const [editStatus, setEditStatus] = useState<"active" | "inactive">("active");
  const [searchQuery, setSearchQuery] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  const {
    data: branches,
    setData: setBranches,
    isLoading: branchesLoading,
  } = useSync(async (): Promise<BranchRow[]> => {
    if (!orgId) return [];
    return await BranchModel.find({
      where: { organization: orgId },
      order: { isMain: "desc", id: "asc" },
    });
  }, [orgId]);

  if (!workspace) return null;
  const { org, branch: activeBranch, setWorkspace } = workspace;

  const syncWorkspaceBranches = (nextRows: BranchRow[]) => {
    const activeList = nextRows
      .filter((b) => b.status === "active")
      .sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.id - b.id)
      .map((b) => ({
        id: b.id,
        name: b.name,
        bid: b.bid,
        isMain: b.isMain,
        address: b.address,
        state: b.state,
        phone: b.phone,
        timezone: b.timezone,
      }));

    setWorkspace((prev) => {
      if (!prev) return prev;
      const updatedCurrent =
        activeList.find((b) => b.id === prev.branch.id) ??
        activeList.find((b) => b.isMain) ??
        activeList[0] ??
        prev.branch;
      return {
        ...prev,
        branch: updatedCurrent,
        branches: activeList,
        org: {
          ...prev.org,
          branchId: updatedCurrent.id,
          branchName: updatedCurrent.name,
          branchBid: updatedCurrent.bid,
          branchCount: activeList.length,
        },
      };
    });
  };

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
    setEditState(b.state ?? "");
    setEditTimezone(b.timezone);
    setEditStatus(b.status);
    setError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      const parsed = editBranchSchema.parse({
        name: editName.trim(),
        timezone: editTimezone.trim(),
        status: editStatus,
      })!;

      const nextStatus = editing.isMain ? "active" : parsed.status;
      const nextEmail = editEmail.trim() || null;
      const nextPhone = editPhone.trim() || null;
      const nextAddress = editAddress.trim() || null;
      const nextState = editState.trim() || null;

      await BranchModel.update({
        where: { id: editing.id },
        data: {
          name: parsed.name,
          email: nextEmail,
          phone: nextPhone,
          address: nextAddress,
          state: nextState,
          timezone: parsed.timezone,
          status: nextStatus,
        },
      });

      const targetId = editing.id;
      const nextList = list.map((b) =>
        b.id === targetId
          ? {
              ...b,
              name: parsed.name,
              email: nextEmail,
              phone: nextPhone,
              address: nextAddress,
              state: nextState,
              timezone: parsed.timezone,
              status: nextStatus,
            }
          : b,
      );
      setBranches(nextList);
      syncWorkspaceBranches(nextList);
      setEditing(null);
      toast.add({ title: "Branch details updated.", type: "success" });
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
    try {
      await BranchModel.update({
        where: { organization: org.id, isMain: true },
        data: { isMain: false },
      });
      await BranchModel.update({
        where: { id: target.id },
        data: { isMain: true, status: "active" },
      });
      const nextList = list
        .map((b) =>
          b.id === target.id
            ? { ...b, isMain: true, status: "active" as const }
            : { ...b, isMain: false },
        )
        .sort((a, b) => Number(b.isMain) - Number(a.isMain) || a.id - b.id);
      setBranches(nextList);
      syncWorkspaceBranches(nextList);
      toast.add({
        title: `${target.name} is now the main branch.`,
        type: "success",
      });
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
    const nextStatus: "active" | "inactive" =
      target.status === "active" ? "inactive" : "active";
    try {
      await BranchModel.update({
        where: { id: target.id },
        data: { status: nextStatus },
      });
      const nextList = list.map((b) =>
        b.id === target.id ? { ...b, status: nextStatus } : b,
      );
      setBranches(nextList);
      syncWorkspaceBranches(nextList);
      if (nextStatus === "inactive" && target.id === activeBranch.id) {
        const fallback =
          list.find((b) => b.isMain) ??
          list.find((b) => b.id !== target.id && b.status === "active");
        if (fallback) {
          navigate(`${orgBranchHref(org.oid, fallback.bid)}/settings/branches`);
        }
      }
      toast.add({
        title: `${target.name} is now ${nextStatus === "active" ? "active" : "inactive"}.`,
        type: "success",
      });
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
    try {
      const target = deleting;
      await BranchModel.delete({ where: { id: target.id } });
      const nextList = list.filter((b) => b.id !== target.id);
      setBranches(nextList);
      syncWorkspaceBranches(nextList);
      setDeleting(null);
      if (target.id === activeBranch.id) {
        const fallback =
          list.find((b) => b.isMain) ??
          list.find((b) => b.id !== target.id && b.status === "active");
        if (fallback) {
          navigate(`${orgBranchHref(org.oid, fallback.bid)}/settings/branches`);
        }
      }
      toast.add({ title: `${target.name} deleted.`, type: "success" });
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
      (b.state ?? "").toLowerCase().includes(needle) ||
      (b.address ?? "").toLowerCase().includes(needle) ||
      (b.phone ?? "").toLowerCase().includes(needle)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Branches"
        headingAs="h2"
        description={
          <>Manage store, office, or warehouse locations for {org.name}.</>
        }
        actions={
          <Button
            type="button"
            size="sm"
            responsiveIcon
            aria-label="New Branch"
            title="New Branch"
            onClick={() => setCreateOpen(true)}
          >
            <Plus data-icon="inline-start" />
            <span className="hidden sm:inline">New Branch</span>
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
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
                const locationText = [b.address, b.state]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          {isCurrent && (
                            <span
                              className="size-1.5 shrink-0 rounded-full bg-emerald-500"
                              title="Current branch"
                            />
                          )}
                          <span className="font-medium">{b.name}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="font-mono">{b.bid}</span>
                          {b.isMain && <span>· Main</span>}
                          {isCurrent && (
                            <span className="font-medium text-foreground/80">
                              · Current
                            </span>
                          )}
                        </div>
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
                        <Badge variant="success">Active</Badge>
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
        onCreated={(created) => {
          const newBranch: BranchRow = {
            id: created.branchId,
            bid: created.branchBid,
            name: created.branchName,
            email: created.email,
            phone: created.phone,
            address: created.address,
            state: created.state,
            country: org.country,
            timezone: org.timezone,
            isMain: false,
            status: "active",
          };
          const nextList = [...list, newBranch];
          setBranches(nextList);
          syncWorkspaceBranches(nextList);
          toast.add({ title: "New branch created.", type: "success" });
        }}
      />

      <Sheet
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open && !saving) setEditing(null);
        }}
      >
        <SheetContent side="right" className="w-full p-0 sm:max-w-md">
          <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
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
              <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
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
                    placeholder="+1 555 019 2834"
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
                  <Label htmlFor="edit-branch-state">State</Label>
                  <Input
                    id="edit-branch-state"
                    className="w-full"
                    placeholder="California"
                    value={editState}
                    onChange={(e) => setEditState(e.target.value)}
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

            <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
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
              This action will permanently remove this branch and any
              branch-specific data. This cannot be undone.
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
