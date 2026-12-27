import { useMemo, useState } from "react";
import { Briefcase, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
} from "xanos/ui";
import { HrmApplicantModel, HrmJobModel } from "../db";
import { staffHiringPermission } from "../permission";

export default function HrmRecruitmentPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = staffHiringPermission.has("manage");
  const canDelete = staffHiringPermission.has("delete");

  const [tab, setTab] = useState<"jobs" | "applicants">("jobs");

  const state = useSync(async () => {
    if (!orgId) return { jobs: [], applicants: [] };
    const [jobs, applicants] = await Promise.all([
      HrmJobModel.find({ where: { organization: orgId }, order: { id: "desc" } }),
      HrmApplicantModel.find({ where: { organization: orgId }, order: { id: "desc" } }),
    ]);
    return { jobs, applicants };
  }, [orgId]);

  const jobs = state.data?.jobs ?? [];
  const applicants = state.data?.applicants ?? [];
  const jobMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const j of jobs) m.set(Number(j.id), String(j.title ?? ""));
    return m;
  }, [jobs]);

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Recruitment"
        description="Post job openings and track applicants across hiring stages"
        actions={
          canManage && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  Drawer.open("staff-hiring:applicant", { item: null }, {
                    title: "Add Applicant",
                    onSuccess: () => void state.reload(),
                  })
                }
              >
                <UserPlus className="mr-1.5 size-4" />
                Applicant
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  Drawer.open("staff-hiring:job", { item: null }, {
                    title: "Post Job Opening",
                    onSuccess: () => void state.reload(),
                  })
                }
              >
                <Plus className="mr-1.5 size-4" />
                Post Job
              </Button>
            </div>
          )
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as "jobs" | "applicants")}>
        <TabsList variant="line">
          <TabsTrigger value="jobs">Job Openings ({jobs.length})</TabsTrigger>
          <TabsTrigger value="applicants">Applicants ({applicants.length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "jobs" ? (
        jobs.length === 0 ? (
          <Empty className="border bg-card py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon"><Briefcase /></EmptyMedia>
              <EmptyTitle>No job openings yet</EmptyTitle>
              <EmptyDescription>Create a job posting to start collecting applicants.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Card className="gap-0 overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Openings</TableHead>
                  <TableHead>Status</TableHead>
                  {(canManage || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((j: any) => (
                  <TableRow key={j.id}>
                    <TableCell>
                      <div className="font-medium text-xs">{j.title}</div>
                      {j.location && <div className="text-[11px] text-muted-foreground">{j.location}</div>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{j.department || "—"}</TableCell>
                    <TableCell className="text-xs capitalize text-muted-foreground">{String(j.employmentType).replace("_", " ")}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{j.openings}</TableCell>
                    <TableCell>
                      <Badge variant={j.status === "open" ? "default" : "outline"} className="text-[10px] capitalize">
                        {j.status}
                      </Badge>
                    </TableCell>
                    {(canManage || canDelete) && (
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          {canManage && (
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              onClick={() =>
                                Drawer.open("staff-hiring:job", { item: j }, {
                                  title: `Edit ${j.title}`,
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
                                  title: `Delete "${j.title}"?`,
                                  onConfirm: async () => {
                                    await HrmJobModel.delete({ where: { id: Number(j.id) } });
                                    toast.add({ title: "Job deleted.", type: "success" });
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
          </Card>
        )
      ) : applicants.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><UserPlus /></EmptyMedia>
            <EmptyTitle>No applicants yet</EmptyTitle>
            <EmptyDescription>Add candidates to track them from applied to hired.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Job Opening</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Stage</TableHead>
                {(canManage || canDelete) && <TableHead className="w-24 text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {applicants.map((a: any) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium text-xs">{a.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {jobMap.get(extractRelationId(a.job)) ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {a.phone || a.email || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={a.stage === "hired" ? "default" : a.stage === "rejected" ? "destructive" : "secondary"}
                      className="text-[10px] capitalize"
                    >
                      {a.stage}
                    </Badge>
                  </TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {canManage && (
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() =>
                              Drawer.open("staff-hiring:applicant", { item: a }, {
                                title: `Edit ${a.name}`,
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
                                title: `Remove applicant ${a.name}?`,
                                onConfirm: async () => {
                                  await HrmApplicantModel.delete({ where: { id: Number(a.id) } });
                                  toast.add({ title: "Applicant removed.", type: "success" });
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
        </Card>
      )}
    </div>
  );
}
