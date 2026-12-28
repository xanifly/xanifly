import { Award, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { EmployeePerformanceModel } from "../../db";
import { buildEmployeeNameMap } from "../../lib/staffLoader";
import { employeesPermission } from "../../permission";

export default function HrmPerformancePage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("reviews");
  const canDelete = employeesPermission.has("delete");

  const state = useSync(async () => {
    if (!orgId) return { reviews: [], empMap: new Map<number, string>() };
    const [empMap, reviews] = await Promise.all([
      buildEmployeeNameMap(orgId),
      EmployeePerformanceModel.find({ where: { organization: orgId }, order: { id: "desc" } }),
    ]);
    return { reviews, empMap };
  }, [orgId]);

  const reviews = state.data?.reviews ?? [];
  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Performance"
        description="Track goals, ratings, and periodic employee evaluations"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open("employees:performance", { item: null }, {
                  title: "Add Performance Review",
                  onSuccess: () => void state.reload(),
                })
              }
            >
              <Plus className="mr-1.5 size-4" />
              New Review
            </Button>
          )
        }
      />

      {state.isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead className="hidden md:table-cell">Feedback</TableHead>
                <TableHead className="hidden sm:table-cell">Reviewer</TableHead>
                {(canManage || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell><Skeleton className="h-3.5 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-12" /></TableCell>
                  <TableCell className="hidden md:table-cell"><Skeleton className="h-3.5 w-44" /></TableCell>
                  <TableCell className="hidden sm:table-cell"><Skeleton className="h-3.5 w-24" /></TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        <Skeleton className="size-7 rounded-md" />
                        <Skeleton className="size-7 rounded-md" />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : reviews.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Award /></EmptyMedia>
            <EmptyTitle>No performance reviews yet</EmptyTitle>
            <EmptyDescription>Evaluate employee performance by quarter or year.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead className="hidden md:table-cell">Feedback</TableHead>
                <TableHead className="hidden sm:table-cell">Reviewer</TableHead>
                {(canManage || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {reviews.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium text-xs">
                    {state.data?.empMap.get(extractRelationId(r.employee)) ?? "Employee"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{r.period}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-500">
                      <Star className="size-3.5 fill-amber-500" />
                      {r.rating}/5
                    </span>
                  </TableCell>
                  <TableCell className="hidden max-w-[260px] truncate text-xs text-muted-foreground md:table-cell">
                    {r.feedback || r.goals || "—"}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                    {r.reviewerName || "—"}
                  </TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {canManage && (
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() =>
                              Drawer.open("employees:performance", { item: r }, {
                                title: "Edit Review",
                                onSuccess: () => void state.reload(),
                              })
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
                                title: "Delete this review?",
                                onConfirm: async () => {
                                  await EmployeePerformanceModel.delete({ where: { id: Number(r.id) } });
                                  toast.add({ title: "Review deleted.", type: "success" });
                                  await state.reload();
                                },
                              })
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
