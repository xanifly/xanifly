import { useState } from "react";
import { Building2, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import { TeamDepartmentsTableSkeleton } from "@/skeleton/user/settings/TeamSettingsSkeleton";
import { OrganizationTeamDepartmentModel } from "xanos/db";

export type TeamDepartmentRow = {
  id: number;
  name: string;
  description: string | null;
  status: "active" | "inactive";
};

export function TeamDepartmentsTab({
  orgId,
  onChanged,
}: {
  orgId: number;
  onChanged?: () => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TeamDepartmentRow | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TeamDepartmentRow | null>(
    null,
  );

  const state = useSync(async () => {
    if (!orgId) return [] as TeamDepartmentRow[];
    const rows = await OrganizationTeamDepartmentModel.find({
      where: { organization: orgId },
      order: { name: "asc" },
    });
    return (rows ?? []).map((r: any) => ({
      id: Number(r.id),
      name: String(r.name ?? ""),
      description: typeof r.description === "string" ? r.description : null,
      status: (r.status === "inactive" ? "inactive" : "active") as
        | "active"
        | "inactive",
    }));
  }, [orgId]);

  const rows = state.data ?? [];

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setStatus("active");
    setDialogOpen(true);
  };

  const openEdit = (row: TeamDepartmentRow) => {
    setEditing(row);
    setName(row.name);
    setDescription(row.description ?? "");
    setStatus(row.status);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !orgId) return;
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        name: name.trim(),
        description: description.trim() || null,
        status,
      };
      if (editing) {
        await OrganizationTeamDepartmentModel.update({
          where: { id: editing.id },
          data,
        });
        toast.add({ title: "Department updated.", type: "success" });
      } else {
        await OrganizationTeamDepartmentModel.create({ data });
        toast.add({ title: "Department created.", type: "success" });
      }
      setDialogOpen(false);
      await state.reload();
      onChanged?.();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to save department.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await OrganizationTeamDepartmentModel.delete({
        where: { id: deleteTarget.id },
      });
      toast.add({ title: `${deleteTarget.name} deleted.`, type: "success" });
      setDeleteTarget(null);
      await state.reload();
      onChanged?.();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to delete department.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Organize your team into departments like Sales, Support, or Warehouse.
        </p>
        <Button type="button" size="sm" onClick={openCreate}>
          <Plus className="mr-1.5 size-4" />
          Add Department
        </Button>
      </div>

      {state.isLoading ? (
        <TeamDepartmentsTableSkeleton />
      ) : rows.length === 0 ? (
        <Empty className="rounded-xl border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>No departments yet</EmptyTitle>
            <EmptyDescription>
              Create departments to group your team members and designations.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table className="[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4">
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.description || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={row.status === "active" ? "secondary" : "outline"}
                      className="capitalize"
                    >
                      {row.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEdit(row)}
                        aria-label={`Edit ${row.name}`}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget(row)}
                        aria-label={`Delete ${row.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Department" : "New Department"}
            </DialogTitle>
            <DialogDescription>
              Departments are shared across your organization.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="team-dept-name">Name *</Label>
              <Input
                id="team-dept-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sales, Support, Accounts"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="team-dept-desc">Description</Label>
              <Textarea
                id="team-dept-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional note about this department"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
                {editing ? "Save Changes" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget?.name}?</DialogTitle>
            <DialogDescription>
              Existing team members and designations will be unlinked safely.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={saving}
              onClick={() => void handleDelete()}
            >
              {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
