import { useMemo } from "react";
import {
  CalendarClock,
  Pencil,
  Settings2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Drawer, orgBranchHref } from "xanos";
import { useDataTable, useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  DataTable,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  KpiCard,
  SectionPageHeader,
  Skeleton,
  type ColumnDef,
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

  const table = useDataTable(
    {
      status: "all",
      q: "",
      page: 1,
      pageSize: 15,
    },
    { tabKey: "status" },
  );
  const statusTab = table.filters.status || "all";
  const search = table.search;
  const page = table.page;
  const pageSize = table.pageSize;

  const state = useSync(async () => {
    if (!orgId) return [] as StaffMember[];
    return loadOrgStaff(orgId, {
      branchId: !isOwner ? workspace?.branch.id : null,
    });
  }, [orgId, isOwner, workspace?.branch.id]);

  const rows = state.data ?? [];
  const activeCount = useMemo(
    () => rows.filter((r) => r.status === "active").length,
    [rows],
  );
  const onLeaveCount = useMemo(
    () => rows.filter((r) => r.status === "on_leave").length,
    [rows],
  );
  const monthlyTotal = useMemo(
    () =>
      rows
        .filter((r) => r.status === "active")
        .reduce((s, r) => s + r.baseSalary, 0),
    [rows],
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((emp) => {
      if (statusTab !== "all" && emp.status !== statusTab) return false;
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        (emp.employeeCode ?? "").toLowerCase().includes(q) ||
        (emp.departmentName ?? "").toLowerCase().includes(q) ||
        (emp.designationTitle ?? "").toLowerCase().includes(q) ||
        (emp.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, statusTab, search]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize]);

  const columns = useMemo<ColumnDef<StaffMember>[]>(() => {
    const cols: ColumnDef<StaffMember>[] = [
      {
        accessorKey: "name",
        meta: {
          label: "Employee",
          skeleton: () => (
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <div className="flex flex-col gap-1">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ),
        },
        header: "Employee",
        cell: ({ row }) => {
          const emp = row.original;
          return (
            <div className="flex items-center gap-2.5">
              <Avatar className="size-8 border">
                {emp.avatar && <AvatarImage src={emp.avatar} alt={emp.name} />}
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
          );
        },
      },
      {
        accessorKey: "designationTitle",
        meta: {
          label: "Role",
          skeleton: () => <Skeleton className="h-3.5 w-24" />,
        },
        header: "Role",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.designationTitle}</span>
        ),
      },
      {
        accessorKey: "phone",
        meta: {
          label: "Phone",
          skeleton: () => <Skeleton className="h-3.5 w-24" />,
        },
        header: () => <span className="hidden md:inline">Phone</span>,
        cell: ({ row }) => (
          <span className="hidden text-xs text-muted-foreground md:inline">
            {row.original.phone || "—"}
          </span>
        ),
      },
      {
        accessorKey: "status",
        meta: {
          label: "Status",
          skeleton: () => <Skeleton className="h-5 w-16 rounded-full" />,
        },
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={row.original.status === "active" ? "default" : "outline"}
            className="text-[10px] capitalize"
          >
            {row.original.status.replace("_", " ")}
          </Badge>
        ),
      },
    ];

    if (canPayroll) {
      cols.push({
        accessorKey: "baseSalary",
        meta: {
          label: "Salary",
          skeleton: () => <Skeleton className="ml-auto h-3.5 w-20" />,
        },
        header: () => <div className="text-right">Salary</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-semibold">
            {currency}{" "}
            {row.original.baseSalary.toLocaleString("en-US", {
              minimumFractionDigits: 2,
            })}
          </div>
        ),
      });
    }

    if (canManage) {
      cols.push({
        id: "actions",
        meta: {
          label: "HR Profile",
          skeleton: () => <Skeleton className="ml-auto size-7 rounded-md" />,
        },
        header: () => <div className="text-right">HR Profile</div>,
        cell: ({ row }) => {
          const emp = row.original;
          return (
            <div className="text-right">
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
            </div>
          );
        },
      });
    }

    return cols;
  }, [canPayroll, canManage, currency, state]);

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
        <KpiCard
          title="Active Staff"
          value={activeCount}
          subtitle={`${rows.length} total team members`}
          icon={UserCheck}
          tone="emerald"
          isLoading={state.isLoading && rows.length === 0}
          onClick={() => table.setFilter("status", "active")}
        />
        <KpiCard
          title="On Leave"
          value={onLeaveCount}
          subtitle="Currently away"
          icon={CalendarClock}
          tone="amber"
          isLoading={state.isLoading && rows.length === 0}
          onClick={() => table.setFilter("status", "on_leave")}
        />
        {canPayroll && (
          <KpiCard
            title="Monthly Base Payroll"
            value={`${currency} ${monthlyTotal.toLocaleString("en-US", {
              minimumFractionDigits: 2,
            })}`}
            subtitle="Active staff base salary"
            icon={Wallet}
            tone="sky"
            isLoading={state.isLoading && rows.length === 0}
            onClick={() => table.setFilter("status", "all")}
          />
        )}
      </div>

      <DataTable
        table={table}
        columns={columns}
        data={pagedRows}
        totalItems={filteredRows.length}
        getRowId={(r) => String(r.teamId)}
        isLoading={state.isLoading && rows.length === 0}
        search={{
          placeholder: "Search by name, code, department, or phone...",
        }}
        tabs={{
          items: [
            { value: "all", label: "All", count: rows.length },
            { value: "active", label: "Active", count: activeCount },
            { value: "on_leave", label: "On Leave", count: onLeaveCount },
          ],
        }}
        emptyState={
          <Empty className="border bg-card py-14">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>
                {table.hasActiveFilters
                  ? "No matching employees"
                  : "No team members yet"}
              </EmptyTitle>
              <EmptyDescription>
                {table.hasActiveFilters
                  ? "Try clearing your search or status filter."
                  : "Add members in Settings → Team to manage their HR profiles and payroll here."}
              </EmptyDescription>
            </EmptyHeader>
            {!table.hasActiveFilters && (canManage || isOwner) && (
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
        }
      />
    </div>
  );
}
