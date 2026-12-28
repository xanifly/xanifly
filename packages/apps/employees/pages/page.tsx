import { Pencil, Settings2, UserPlus, Users } from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Drawer, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "xanos/ui";
import { loadOrgStaff, type StaffMember } from "../lib/staffLoader";
import { employeesPermission } from "../permission";

export default function EmployeesDirectoryPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canManage = employeesPermission.has("manage");
  const canPayroll = employeesPermission.has("payroll");

  const state = useSync(async () => {
    if (!orgId) return [] as StaffMember[];
    return loadOrgStaff(orgId, {
      branchId: !isOwner ? workspace?.branch.id : null,
    });
  }, [orgId, isOwner, workspace?.branch.id]);

  const rows = state.data ?? [];
  const monthlyTotal = rows
    .filter((r) => r.status === "active")
    .reduce((s, r) => s + r.baseSalary, 0);

  if (!workspace) return null;

  const teamSettingsHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/settings/team`;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Employees"
        description={
          canPayroll
            ? `${rows.length} team members · Monthly payroll: ${currency} ${monthlyTotal.toLocaleString()}`
            : `${rows.length} team members synced from Settings → Team`
        }
        actions={
          (canManage || isOwner) && (
            <div className="flex items-center gap-2">
              {isOwner && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(teamSettingsHref)}
                >
                  <Settings2 className="mr-1.5 size-4" />
                  Manage Team
                </Button>
              )}
              <Button
                size="sm"
                onClick={() =>
                  Drawer.open(
                    "core:team-member",
                    { defaultAllowLogin: false },
                    {
                      title: "Add Employee",
                      description:
                        "Add a team member with department, designation, and personal details.",
                      onSuccess: () => void state.reload(),
                    },
                  )
                }
              >
                <UserPlus className="mr-1.5 size-4" />
                Add Employee
              </Button>
            </div>
          )
        }
      />

      <div
        className={
          canPayroll
            ? "grid gap-3.5 sm:grid-cols-3"
            : "grid gap-3.5 sm:grid-cols-2"
        }
      >
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Active Staff</span>
            <div className="mt-1 font-mono text-2xl font-bold">
              {state.isLoading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                rows.filter((r) => r.status === "active").length
              )}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">On Leave</span>
            <div className="mt-1 font-mono text-2xl font-bold text-amber-500">
              {state.isLoading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                rows.filter((r) => r.status === "on_leave").length
              )}
            </div>
          </CardContent>
        </Card>
        {canPayroll && (
          <Card className="py-0">
            <CardContent className="p-4">
              <span className="text-xs text-muted-foreground">
                Monthly Base Payroll
              </span>
              <div className="mt-1 font-mono text-2xl font-bold">
                {state.isLoading ? (
                  <Skeleton className="h-8 w-32" />
                ) : (
                  <>
                    {currency}{" "}
                    {monthlyTotal.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                    })}
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {state.isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                <TableHead>Status</TableHead>
                {canPayroll && (
                  <TableHead className="text-right">Salary</TableHead>
                )}
                {canManage && (
                  <TableHead className="w-20 text-right">HR Profile</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3, 4].map((idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Skeleton className="size-8 shrink-0 rounded-full" />
                      <div className="flex flex-col gap-1">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-3.5 w-24" />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Skeleton className="h-3.5 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </TableCell>
                  {canPayroll && (
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto h-3.5 w-20" />
                    </TableCell>
                  )}
                  {canManage && (
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto size-7 rounded-md" />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : rows.length === 0 ? (
        <Empty className="rounded-xl border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Users />
            </EmptyMedia>
            <EmptyTitle>No team members yet</EmptyTitle>
            <EmptyDescription>
              Add members in Settings → Team to manage their HR profiles and
              payroll here.
            </EmptyDescription>
          </EmptyHeader>
          {(canManage || isOwner) && (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={() =>
                  Drawer.open(
                    "core:team-member",
                    { defaultAllowLogin: false },
                    {
                      title: "Add Employee",
                      description:
                        "Add a team member with department, designation, and personal details.",
                      onSuccess: () => void state.reload(),
                    },
                  )
                }
              >
                <UserPlus className="mr-1.5 size-4" />
                Add Employee
              </Button>
              {isOwner && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(teamSettingsHref)}
                >
                  Open Team Settings
                </Button>
              )}
            </div>
          )}
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden md:table-cell">Phone</TableHead>
                <TableHead>Status</TableHead>
                {canPayroll && (
                  <TableHead className="text-right">Salary</TableHead>
                )}
                {canManage && (
                  <TableHead className="w-20 text-right">HR Profile</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((emp) => (
                <TableRow key={emp.teamId}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar className="size-8 border">
                        {emp.avatar && (
                          <AvatarImage src={emp.avatar} alt={emp.name} />
                        )}
                        <AvatarFallback className="text-[10px] font-semibold">
                          {emp.name
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((p) => p[0]?.toUpperCase() ?? "")
                            .join("") || "EM"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-medium">
                          <span className="truncate">{emp.name}</span>
                          {emp.hasLogin && (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 text-[9px]"
                            >
                              Login
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {[emp.employeeCode, emp.departmentName]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    {emp.designationTitle}
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                    {emp.phone || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={emp.status === "active" ? "default" : "outline"}
                      className="text-[10px] capitalize"
                    >
                      {emp.status.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  {canPayroll && (
                    <TableCell className="text-right font-mono text-xs font-semibold">
                      {currency}{" "}
                      {emp.baseSalary.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}
                    </TableCell>
                  )}
                  {canManage && (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Edit HR Profile"
                        onClick={() =>
                          Drawer.open(
                            "employees:employee",
                            { staff: emp },
                            {
                              title: `HR Profile — ${emp.name}`,
                              onSuccess: () => void state.reload(),
                            },
                          )
                        }
                      >
                        <Pencil className="size-3.5" />
                      </Button>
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
