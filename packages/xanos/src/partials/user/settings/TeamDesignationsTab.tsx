import { useMemo, useState } from "react";
import { Briefcase, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { extractRelationId } from "@/lib/utils";
import { TeamDesignationsTableSkeleton } from "@/skeleton/user/settings/TeamSettingsSkeleton";
import {
  OrganizationTeamDepartmentModel,
  OrganizationTeamDesignationModel,
} from "xanos/db";

export type TeamDesignationRow = {
  id: number;
  title: string;
  departmentId: number | null;
  description: string | null;
  status: "active" | "inactive";
};

export function TeamDesignationsTab({
  orgId,
  onChanged,
}: {
  orgId: number;
  onChanged?: () => void;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TeamDesignationRow | null>(null);
  const [title, setTitle] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TeamDesignationRow | null>(
    null,
  );

  const state = useSync(async () => {
    if (!orgId) {
      return {
        designations: [] as TeamDesignationRow[],
        departments: [] as Array<{ id: number; name: string }>,
      };
    }
    const [desigRows, deptRows] = await Promise.all([
      OrganizationTeamDesignationModel.find({
        where: { organization: orgId },
        order: { title: "asc" },
      }),
      OrganizationTeamDepartmentModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
      }),
    ]);

    return {
      designations: (desigRows ?? []).map((r: any) => {
        const depId = extractRelationId(r.department);
        return {
          id: Number(r.id),
          title: String(r.title ?? ""),
          departmentId: depId > 0 ? depId : null,
          description: typeof r.description === "string" ? r.description : null,
          status: (r.status === "inactive" ? "inactive" : "active") as
            | "active"
            | "inactive",
        };
      }),
      departments: (deptRows ?? []).map((d: any) => ({
        id: Number(d.id),
        name: String(d.name ?? ""),
      })),
    };
  }, [orgId]);

  const designations = state.data?.designations ?? [];
  const departments = state.data?.departments ?? [];

  const deptMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const d of departments) map.set(d.id, d.name);
    return map;
  }, [departments]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setDepartmentId("");
    setDescription("");
    setStatus("active");
    setDialogOpen(true);
  };

  const openEdit = (row: TeamDesignationRow) => {
    setEditing(row);
    setTitle(row.title);
    setDepartmentId(row.departmentId ? String(row.departmentId) : "");
    setDescription(row.description ?? "");
    setStatus(row.status);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !orgId) return;
    setSaving(true);
    try {
      const data = {
        organization: orgId,
        department: departmentId ? Number(departmentId) : null,
        title: title.trim(),
        description: description.trim() || null,
        status,
      };
      if (editing) {
        await OrganizationTeamDesignationModel.update({
          where: { id: editing.id },
          data,
        });
        toast.add({ title: "Designation updated.", type: "success" });
      } else {
        await OrganizationTeamDesignationModel.create({ data });
        toast.add({ title: "Designation created.", type: "success" });
      }
      setDialogOpen(false);
      await state.reload();
      onChanged?.();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to save designation.",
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
      await OrganizationTeamDesignationModel.delete({
        where: { id: deleteTarget.id },
      });
      toast.add({ title: `${deleteTarget.title} deleted.`, type: "success" });
      setDeleteTarget(null);
      await state.reload();
      onChanged?.();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to delete designation.",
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
          Define job titles like Manager, Cashier, or Support Agent. Department is optional.
        </p>
        <Button type="button" size="sm" onClick={openCreate}>
          <Plus className="mr-1.5 size-4" />
          Add Designation
        </Button>
      </div>

      {state.isLoading ? (
        <TeamDesignationsTableSkeleton />
      ) : designations.length === 0 ? (
        <Empty className="rounded-xl border bg-card py-10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Briefcase />
            </EmptyMedia>
            <EmptyTitle>No designations yet</EmptyTitle>
            <EmptyDescription>
              Create job titles to assign clear roles across your team.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table className="[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4">
            <TableHeader>
              <TableRow>
                <TableHead>Designation</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {designations.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {row.departmentId ? (deptMap.get(row.departmentId) ?? "—") : "—"}
                  </TableCell>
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
                        aria-label={`Edit ${row.title}`}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget(row)}
                        aria-label={`Delete ${row.title}`}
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
              {editing ? "Edit Designation" : "New Designation"}
            </DialogTitle>
            <DialogDescription>
              Optionally link this designation to a department.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="team-desig-title">Title *</Label>
              <Input
                id="team-desig-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Store Manager, Cashier"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Department</Label>
              <Select
                value={departmentId || null}
                onValueChange={(v) => setDepartmentId(v ? String(v) : "")}
              >
                <SelectTrigger
                  className="w-full"
                  onClear={departmentId ? () => setDepartmentId("") : undefined}
                  clearLabel="Clear department"
                >
                  <SelectValue placeholder="Select department">
                    {departmentId
                      ? (deptMap.get(Number(departmentId)) ??
                        "Select department")
                      : "Select department"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="team-desig-desc">Description</Label>
              <Textarea
                id="team-desig-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional note about this role"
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
            <DialogTitle>Delete {deleteTarget?.title}?</DialogTitle>
            <DialogDescription>
              Team members with this designation will be unlinked safely.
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
