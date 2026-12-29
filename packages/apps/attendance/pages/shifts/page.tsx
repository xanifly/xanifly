import { Clock, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Skeleton,
  toast,
} from "xanos/ui";
import { AttendanceShiftModel } from "../../db";
import { formatTime12h } from "../../lib/attendanceUtils";
import { attendancePermission } from "../../permission";

export default function AttendanceShiftsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = attendancePermission.has("manage");
  const canDelete = attendancePermission.has("delete");

  const state = useSync(
    () =>
      orgId
        ? AttendanceShiftModel.find({
            where: { organization: orgId },
            order: { id: "asc" },
          })
        : Promise.resolve([]),
    [orgId],
  );
  const shifts = state.data ?? [];
  const isLoading = state.isLoading && !state.data;

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Shifts"
        description="Configure work schedules, timings, late grace periods, and working days."
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "attendance:shift",
                  { item: null },
                  {
                    title: "New Shift",
                    onSuccess: () => void state.reload(),
                  },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              New Shift
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="py-0">
              <CardContent className="flex flex-col gap-3 p-5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3.5 w-24" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-28 rounded-full" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : shifts.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Clock />
            </EmptyMedia>
            <EmptyTitle>No shifts configured</EmptyTitle>
            <EmptyDescription>
              Create morning, evening, or full-day shifts for automatic late
              tracking.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shifts.map((s: any) => (
            <Card key={s.id} className="py-0">
              <CardContent className="flex flex-col justify-between gap-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">{s.name}</h3>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      {formatTime12h(s.startTime)} – {formatTime12h(s.endTime)}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    {canManage && (
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        onClick={() =>
                          Drawer.open(
                            "attendance:shift",
                            { item: s },
                            {
                              title: `Edit ${s.name}`,
                              onSuccess: () => void state.reload(),
                            },
                          )
                        }
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          void Confirm.danger({
                            title: `Delete ${s.name}?`,
                            onConfirm: async () => {
                              await AttendanceShiftModel.delete({
                                where: { id: Number(s.id) },
                              });
                              toast.add({
                                title: `${s.name} deleted.`,
                                type: "success",
                              });
                              await state.reload();
                            },
                          })
                        }
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Badge variant="secondary" className="text-[10px]">
                    Grace: {s.graceMinutes}m
                  </Badge>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {String(s.workDays ?? "").split(",").filter(Boolean).join(" · ")}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
