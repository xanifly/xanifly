import { Award, MoreHorizontal, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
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
import { RatingModel, type RatingStatus } from "@xanos/ratings/db";
import { Ratings } from "@xanos/ratings/lib";
import { RATING_STATUS_META, formatShortDate } from "@xanos/ratings/utils";
import { loadOrgStaff, type StaffMember } from "../../lib/staffLoader";
import { employeesPermission } from "../../permission";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export default function HrmPerformancePage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("reviews");
  const canDelete = employeesPermission.has("delete");

  const state = useSync(async () => {
    if (!orgId) return { reviews: [], staffMap: new Map<number, StaffMember>() };
    const [staff, reviews] = await Promise.all([
      loadOrgStaff(orgId),
      RatingModel.find({
        where: {
          organization: orgId,
          sourceApp: "employees",
          entityType: "employee",
        },
        order: { id: "desc" },
        limit: { take: 500 },
      }),
    ]);
    const staffMap = new Map<number, StaffMember>();
    for (const s of staff) {
      staffMap.set(s.employeeId, s);
    }
    return { reviews: (reviews ?? []) as any[], staffMap };
  }, [orgId]);

  const reviews = state.data?.reviews ?? [];
  if (!workspace) return null;

  const openNewReview = () => {
    Drawer.open(
      "ratings:rate",
      {
        rating: null,
        sourceApp: "employees",
        entityType: "employee",
        defaultCriteria: ["Quality", "Communication", "Punctuality"],
        onChanged: () => void state.reload(),
      },
      {
        title: "New Performance Rating",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const openEditReview = (r: any) => {
    Drawer.open(
      "ratings:rate",
      {
        rating: r,
        onChanged: () => void state.reload(),
      },
      {
        title: r.title || "Performance Rating",
        onSuccess: () => void state.reload(),
      },
    );
  };

  const deleteReview = (r: any) => {
    void Confirm.danger({
      title: "Delete this performance rating?",
      description: "This rating and feedback will be permanently removed.",
      onConfirm: async () => {
        await Ratings.delete(Number(r.id));
        toast.add({ title: "Performance rating deleted.", type: "success" });
        await state.reload();
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Performance"
        description="Employee performance ratings powered by the shared Ratings workspace."
        actions={
          canManage && (
            <Button size="sm" onClick={openNewReview}>
              <Plus className="mr-1.5 size-4" />
              New Review
            </Button>
          )
        }
      />

      {state.isLoading && !state.data ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Headline / Period</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead className="hidden md:table-cell">Feedback</TableHead>
                <TableHead className="hidden sm:table-cell">Rated By</TableHead>
                <TableHead>Status</TableHead>
                {(canManage || canDelete) && (
                  <TableHead className="w-14 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell><Skeleton className="h-3.5 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-12" /></TableCell>
                  <TableCell className="hidden md:table-cell"><Skeleton className="h-3.5 w-44" /></TableCell>
                  <TableCell className="hidden sm:table-cell"><Skeleton className="h-3.5 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto size-7 rounded-md" />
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
            <EmptyTitle>No performance ratings yet</EmptyTitle>
            <EmptyDescription>
              Evaluate employee performance by quarter, project, or KPIs. They also appear in the Ratings app.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Headline / Period</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead className="hidden md:table-cell">Feedback</TableHead>
                <TableHead className="hidden sm:table-cell">Rated By</TableHead>
                <TableHead>Status</TableHead>
                {(canManage || canDelete) && (
                  <TableHead className="w-14 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {reviews.map((r: any) => {
                const st = (r.status as RatingStatus) || "published";
                const stMeta = RATING_STATUS_META[st];
                const emp = state.data?.staffMap.get(Number(r.entityId ?? 0));
                const empName = emp?.name ?? r.entityName ?? "Employee";
                return (
                  <TableRow
                    key={r.id}
                    className="cursor-pointer"
                    onClick={() => openEditReview(r)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar className="size-8 shrink-0 border">
                          {emp?.avatar && (
                            <AvatarImage src={emp.avatar} alt={empName} />
                          )}
                          <AvatarFallback className="text-xs font-semibold">
                            {getInitials(empName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium">
                            {empName}
                          </div>
                          {emp?.designationTitle && (
                            <div className="truncate text-[10px] text-muted-foreground">
                              {emp.designationTitle}
                            </div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div>{r.title || "—"}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {formatShortDate(r.createdAt)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-amber-500">
                        <Star className="size-3.5 fill-amber-500" />
                        {r.rating}/5
                      </span>
                    </TableCell>
                    <TableCell className="hidden max-w-[260px] truncate text-xs text-muted-foreground md:table-cell">
                      {r.comment || "—"}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                      {r.ratedByName || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${stMeta?.className ?? ""}`}
                      >
                        {stMeta?.label ?? st}
                      </Badge>
                    </TableCell>
                    {(canManage || canDelete) && (
                      <TableCell
                        className="text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Actions"
                              />
                            }
                          >
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            {canManage && (
                              <DropdownMenuItem
                                className="whitespace-nowrap"
                                onClick={() => openEditReview(r)}
                              >
                                <Pencil className="mr-2 size-3.5 shrink-0" />
                                Open in Ratings
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <>
                                {canManage && <DropdownMenuSeparator />}
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => deleteReview(r)}
                                >
                                  <Trash2 className="mr-2 size-3.5" />
                                  Delete
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
