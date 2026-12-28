import { useEffect, useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  CalendarCheck,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageSquarePlus,
  MessageSquareText,
  Search,
  Users,
} from "lucide-react";
import { useSync } from "xansync";
import { extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Calendar,
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SectionPageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "xanos/ui";
import { loadOrgStaff } from "@xanos/employees/lib";
import {
  HrmAttendanceModel,
  type AttendanceStatus,
} from "../db";
import { attendancePermission } from "../permission";

type AttendanceRecord = {
  id: number;
  status: AttendanceStatus;
  note: string;
};

type FilterKey = "all" | "unmarked" | AttendanceStatus;

const STATUS_META: Record<
  AttendanceStatus,
  { label: string; activeClass: string; badgeClass: string }
> = {
  present: {
    label: "Present",
    activeClass:
      "border-emerald-500/70 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    badgeClass: "text-emerald-600 dark:text-emerald-400",
  },
  late: {
    label: "Late",
    activeClass:
      "border-amber-500/70 bg-amber-500/15 text-amber-700 dark:text-amber-400",
    badgeClass: "text-amber-600 dark:text-amber-400",
  },
  absent: {
    label: "Absent",
    activeClass:
      "border-rose-500/70 bg-rose-500/15 text-rose-700 dark:text-rose-400",
    badgeClass: "text-rose-600 dark:text-rose-400",
  },
  leave: {
    label: "Leave",
    activeClass:
      "border-sky-500/70 bg-sky-500/15 text-sky-700 dark:text-sky-400",
    badgeClass: "text-sky-600 dark:text-sky-400",
  },
};

const STATUSES: AttendanceStatus[] = ["present", "late", "absent", "leave"];

function getTodayYmd(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function shiftDateYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return getTodayYmd();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatReadableDate(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function HrmAttendancePage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const canManage = attendancePermission.has("manage");

  const today = useMemo(() => getTodayYmd(), []);
  const [date, setDate] = useState(today);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [localRecords, setLocalRecords] = useState<
    Map<number, AttendanceRecord>
  >(() => new Map());
  const [savingIds, setSavingIds] = useState<Set<number>>(() => new Set());
  const [bulkSaving, setBulkSaving] = useState(false);

  const state = useSync(async () => {
    if (!orgId) {
      return {
        employees: [] as any[],
        records: new Map<number, AttendanceRecord>(),
      };
    }
    const [staff, attendance] = await Promise.all([
      loadOrgStaff(orgId, {
        branchId: !isOwner ? workspace?.branch.id : null,
      }),
      HrmAttendanceModel.find({ where: { organization: orgId, date } }),
    ]);
    const activeStaff = staff.filter((s) => s.status === "active");
    const teamByEmployeeId = new Map<number, number>();
    for (const s of activeStaff) {
      teamByEmployeeId.set(s.teamId, s.teamId);
    }
    const employees = activeStaff.map((s) => ({
      id: s.teamId,
      teamId: s.teamId,
      employeeId: s.employeeId,
      branch: s.branchId,
      name: s.name,
      roleTitle: s.designationTitle,
      department: s.departmentName,
    }));
    const records = new Map<number, AttendanceRecord>();
    for (const a of attendance) {
      const empId = extractRelationId(a.employee);
      const key = teamByEmployeeId.get(empId);
      if (!key) continue;
      records.set(key, {
        id: Number(a.id),
        status: (a.status ?? "present") as AttendanceStatus,
        note: typeof a.note === "string" ? a.note : "",
      });
    }
    return { employees, records };
  }, [orgId, isOwner, workspace?.branch.id, date]);

  // Sync fetched records into local optimistic state when data or date changes
  useEffect(() => {
    if (state.data?.records) {
      setLocalRecords(new Map(state.data.records));
    }
  }, [state.data?.records]);

  const employees = state.data?.employees ?? [];
  const isLoading = state.isLoading && !state.data;

  const counts = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    let unmarked = 0;
    for (const emp of employees) {
      const rec = localRecords.get(Number(emp.id));
      if (!rec) unmarked++;
      else if (rec.status === "present") present++;
      else if (rec.status === "late") late++;
      else if (rec.status === "absent") absent++;
      else if (rec.status === "leave") leave++;
    }
    const marked = employees.length - unmarked;
    const rate =
      employees.length > 0
        ? Math.round(((present + late) / employees.length) * 100)
        : 0;
    return { present, late, absent, leave, unmarked, marked, rate };
  }, [employees, localRecords]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp: any) => {
      const rec = localRecords.get(Number(emp.id));
      if (filter === "unmarked" && rec) return false;
      if (
        filter !== "all" &&
        filter !== "unmarked" &&
        rec?.status !== filter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = `${emp.name ?? ""} ${emp.roleTitle ?? ""} ${emp.department ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [employees, localRecords, search, filter]);

  const setSaving = (empId: number, active: boolean) => {
    setSavingIds((prev) => {
      const next = new Set(prev);
      if (active) next.add(empId);
      else next.delete(empId);
      return next;
    });
  };

  const markStatus = async (emp: any, status: AttendanceStatus) => {
    if (!canManage || !workspace) return;
    const empId = Number(emp.id);
    const prevRec = localRecords.get(empId);
    if (prevRec?.status === status) return;

    // Optimistic instant update
    setLocalRecords((prev) => {
      const next = new Map(prev);
      next.set(empId, {
        id: prevRec?.id ?? -empId,
        status,
        note: prevRec?.note ?? "",
      });
      return next;
    });

    setSaving(empId, true);
    try {
      if (prevRec && prevRec.id > 0) {
        await HrmAttendanceModel.update({
          where: { id: prevRec.id },
          data: { status },
        });
      } else {
        const resolvedEmpId = Number(emp.teamId);
        const created: any = await HrmAttendanceModel.create({
          data: {
            organization: orgId,
            branch: extractRelationId(emp.branch) || workspace.branch.id,
            employee: resolvedEmpId,
            date,
            status,
            note: prevRec?.note || null,
          },
        });
        const newId = Number(created?.id ?? 0);
        if (newId > 0) {
          setLocalRecords((prev) => {
            const next = new Map(prev);
            const cur = next.get(empId);
            if (cur) next.set(empId, { ...cur, id: newId });
            return next;
          });
        }
      }
    } catch {
      // Rollback on failure
      setLocalRecords((prev) => {
        const next = new Map(prev);
        if (prevRec) next.set(empId, prevRec);
        else next.delete(empId);
        return next;
      });
      toast.add({
        title: `Failed to update attendance for ${emp.name}.`,
        type: "error",
      });
    } finally {
      setSaving(empId, false);
    }
  };

  const saveNote = async (emp: any, nextNote: string) => {
    if (!canManage || !workspace) return;
    const empId = Number(emp.id);
    const trimmed = nextNote.trim();
    const rec = localRecords.get(empId);
    if (!rec || rec.id <= 0) return;
    if (rec.note === trimmed) return;

    setLocalRecords((prev) => {
      const next = new Map(prev);
      const cur = next.get(empId);
      if (cur) next.set(empId, { ...cur, note: trimmed });
      return next;
    });

    setSaving(empId, true);
    try {
      await HrmAttendanceModel.update({
        where: { id: rec.id },
        data: { note: trimmed || null },
      });
    } catch {
      toast.add({ title: "Failed to save note.", type: "error" });
    } finally {
      setSaving(empId, false);
    }
  };

  const handleMarkAllUnmarkedPresent = async () => {
    if (!canManage || !workspace || bulkSaving) return;
    const targets = employees.filter((emp: any) => !localRecords.has(Number(emp.id)));
    if (targets.length === 0) return;

    setBulkSaving(true);
    // Optimistically mark all unmarked as present
    setLocalRecords((prev) => {
      const next = new Map(prev);
      for (const emp of targets) {
        const id = Number(emp.id);
        next.set(id, { id: -id, status: "present", note: "" });
      }
      return next;
    });

    try {
      await Promise.all(
        targets.map((emp: any) =>
          HrmAttendanceModel.create({
            data: {
              organization: orgId,
              branch: extractRelationId(emp.branch) || workspace.branch.id,
              employee: Number(emp.teamId),
              date,
              status: "present",
            },
          }),
        ),
      );
      toast.add({
        title: `Marked ${targets.length} staff present.`,
        type: "success",
      });
      await state.reload();
    } catch {
      toast.add({ title: "Failed to mark all present.", type: "error" });
      await state.reload();
    } finally {
      setBulkSaving(false);
    }
  };

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Attendance"
        description={
          <>
            {formatReadableDate(date)} · {counts.marked}/{employees.length}{" "}
            marked ({counts.rate}%)
          </>
        }
        actions={
          canManage && counts.unmarked > 0 ? (
            <Button
              type="button"
              size="sm"
              disabled={bulkSaving}
              onClick={() => void handleMarkAllUnmarkedPresent()}
            >
              {bulkSaving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <CheckCheck className="mr-1.5 size-4" />
              )}
              Mark Rest Present ({counts.unmarked})
            </Button>
          ) : undefined
        }
      >
        <AttendanceDatePicker
          date={date}
          today={today}
          onChange={setDate}
        />
      </SectionPageHeader>

      {/* Live Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {(
          [
            { key: "present", label: "Present", value: counts.present, cls: "text-emerald-600 dark:text-emerald-400" },
            { key: "late", label: "Late", value: counts.late, cls: "text-amber-600 dark:text-amber-400" },
            { key: "absent", label: "Absent", value: counts.absent, cls: "text-rose-600 dark:text-rose-400" },
            { key: "leave", label: "On Leave", value: counts.leave, cls: "text-sky-600 dark:text-sky-400" },
            { key: "unmarked", label: "Unmarked", value: counts.unmarked, cls: "text-muted-foreground" },
          ] as const
        ).map((item) => {
          const active = filter === item.key;
          return (
            <Card
              key={item.key}
              className={`cursor-pointer py-0 transition-colors ${
                active ? "ring-1 ring-primary bg-muted/30" : "hover:bg-muted/20"
              }`}
              onClick={() =>
                setFilter((cur) => (cur === item.key ? "all" : item.key))
              }
            >
              <CardContent className="flex items-center justify-between p-3.5">
                <span className="text-xs text-muted-foreground">
                  {item.label}
                </span>
                <span className={`font-mono text-lg font-bold ${item.cls}`}>
                  {item.value}
                </span>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Search & Quick Filter Bar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, role or department..."
            className="h-9 pl-8 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {filter !== "all" && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setFilter("all")}
            >
              Clear filter
            </Button>
          )}
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            {savingIds.size > 0 ? (
              <>
                <Loader2 className="size-3 animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <CalendarCheck className="size-3.5" />
                Instant auto-save
              </>
            )}
          </span>
        </div>
      </div>

      {/* Attendance Board Table */}
      <Card className="gap-0 overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="mt-1 h-3 w-20" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Skeleton className="ml-auto h-7 w-60" />
                  </TableCell>
                </TableRow>
              ))
            ) : filteredEmployees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="p-0">
                  <Empty className="py-12">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Users />
                      </EmptyMedia>
                      <EmptyTitle>
                        {employees.length === 0
                          ? "No active employees"
                          : "No matching employees"}
                      </EmptyTitle>
                      <EmptyDescription>
                        {employees.length === 0
                          ? "Add active staff in Employees to start marking attendance."
                          : "Try clearing your search or status filter."}
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </TableCell>
              </TableRow>
            ) : (
              filteredEmployees.map((emp: any) => {
                const empId = Number(emp.id);
                const rec = localRecords.get(empId);
                const cur = rec?.status;
                const isSaving = savingIds.has(empId);

                return (
                  <TableRow key={empId}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium">{emp.name}</span>
                        {isSaving && (
                          <Loader2 className="size-3 animate-spin text-muted-foreground" />
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span>{emp.roleTitle}</span>
                        {emp.department && (
                          <Badge
                            variant="outline"
                            className="h-4 px-1.5 text-[9px]"
                          >
                            {emp.department}
                          </Badge>
                        )}
                      </div>
                      {rec?.note && (
                        <p className="mt-1 max-w-md truncate text-[11px] text-muted-foreground/90">
                          {rec.note}
                        </p>
                      )}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {rec && canManage && (
                          <AttendanceNotePopover
                            employeeName={String(emp.name ?? "Employee")}
                            note={rec.note}
                            onSave={(nextNote) => saveNote(emp, nextNote)}
                          />
                        )}
                        <div className="inline-flex rounded-md border bg-muted/20 p-0.5">
                          {STATUSES.map((s) => {
                            const active = cur === s;
                            return (
                              <button
                                key={s}
                                type="button"
                                disabled={!canManage}
                                onClick={() => void markStatus(emp, s)}
                                className={`rounded-[5px] border px-2.5 py-1 text-[11px] font-medium transition-all ${
                                  active
                                    ? STATUS_META[s].activeClass
                                    : "border-transparent text-muted-foreground hover:bg-background/80 hover:text-foreground"
                                }`}
                              >
                                {STATUS_META[s].label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function AttendanceDatePicker({
  date,
  today,
  onChange,
}: {
  date: string;
  today: string;
  onChange: (ymd: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="inline-flex items-center rounded-md border bg-card">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Previous day"
          onClick={() => onChange(shiftDateYmd(date, -1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 rounded-none px-2.5 text-xs font-medium"
              />
            }
          >
            <CalendarIcon className="size-3.5 text-muted-foreground" />
            <span>{formatReadableDate(date)}</span>
          </PopoverTrigger>
          <PopoverContent align="center" className="w-auto rounded-xl p-1">
            <Calendar
              selected={new Date(`${date}T00:00:00`)}
              onSelect={(picked) => {
                if (!picked) return;
                const ymd = `${picked.getFullYear()}-${String(picked.getMonth() + 1).padStart(2, "0")}-${String(picked.getDate()).padStart(2, "0")}`;
                onChange(ymd);
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Next day"
          onClick={() => onChange(shiftDateYmd(date, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
      {date !== today && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange(today)}
        >
          Today
        </Button>
      )}
    </div>
  );
}

function AttendanceNotePopover({
  employeeName,
  note,
  onSave,
}: {
  employeeName: string;
  note: string;
  onSave: (nextNote: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(note);

  useEffect(() => {
    if (open) setDraft(note);
  }, [open, note]);

  const handleSave = async () => {
    await onSave(draft);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title={note ? `Edit note: ${note}` : "Add note"}
            className={
              note
                ? "text-primary hover:text-primary"
                : "text-muted-foreground/60 hover:text-foreground"
            }
          />
        }
      >
        {note ? (
          <MessageSquareText className="size-3.5" />
        ) : (
          <MessageSquarePlus className="size-3.5" />
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 gap-2.5 rounded-xl p-3">
        <div className="text-xs font-medium">Note for {employeeName}</div>
        <Textarea
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Optional remark (e.g. came late due to traffic)..."
          className="text-xs"
        />
        <div className="flex items-center justify-end gap-1.5">
          {note && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => {
                setDraft("");
                void onSave("");
                setOpen(false);
              }}
            >
              Clear
            </Button>
          )}
          <Button type="button" size="xs" onClick={() => void handleSave()}>
            Save
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
