import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, ChevronRight, Copy, Loader2, Save } from "lucide-react";
import { useSync } from "xansync";
import { OrganizationOfficeHourModel } from "xanos/db";
import { useUserBranchWorkspace } from "@/hooks";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { TimePicker } from "@/components/ui/time-picker";
import { toast } from "@/components/ui/toast";

interface OfficeHourRow {
  id?: number;
  dayOfWeek: number;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
  graceMinutes: number;
  autoCheckout: boolean;
}

const WEEK_DAYS_ORDERED: ReadonlyArray<{
  dayOfWeek: number;
  label: string;
  short: string;
}> = [
  { dayOfWeek: 6, label: "Saturday", short: "Sat" },
  { dayOfWeek: 0, label: "Sunday", short: "Sun" },
  { dayOfWeek: 1, label: "Monday", short: "Mon" },
  { dayOfWeek: 2, label: "Tuesday", short: "Tue" },
  { dayOfWeek: 3, label: "Wednesday", short: "Wed" },
  { dayOfWeek: 4, label: "Thursday", short: "Thu" },
  { dayOfWeek: 5, label: "Friday", short: "Fri" },
];

function buildDefaults(): OfficeHourRow[] {
  return WEEK_DAYS_ORDERED.map((d) => ({
    dayOfWeek: d.dayOfWeek,
    isClosed: d.dayOfWeek === 5, // Friday closed by default
    openTime: "09:00",
    closeTime: "19:00",
    graceMinutes: 15,
    autoCheckout: true,
  }));
}

function formatTime12h(hm?: string | null): string {
  if (!hm) return "—";
  const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!match) return hm;
  const h24 = Number(match[1]);
  const m = Number(match[2]);
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export default function OrganizationOfficeHoursPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [hours, setHours] = useState<OfficeHourRow[]>(() => buildDefaults());
  const [draftHours, setDraftHours] = useState<OfficeHourRow[]>(() =>
    buildDefaults(),
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [graceInput, setGraceInput] = useState("15");
  const graceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedGraceRef = useRef<number>(15);

  const state = useSync(async () => {
    const defaults = buildDefaults();
    if (!orgId) return defaults;

    const rows = (await OrganizationOfficeHourModel.find({
      where: { organization: orgId },
      limit: { take: 20 },
    }).catch(() => [])) as any[];

    const byDay = new Map<number, any>();
    for (const r of rows ?? []) {
      byDay.set(Number(r.dayOfWeek), r);
    }

    return WEEK_DAYS_ORDERED.map((d) => {
      const existing = byDay.get(d.dayOfWeek);
      if (!existing) {
        return defaults.find((x) => x.dayOfWeek === d.dayOfWeek)!;
      }
      return {
        id: Number(existing.id),
        dayOfWeek: d.dayOfWeek,
        isClosed: Boolean(existing.isClosed),
        openTime: String(existing.openTime || "09:00"),
        closeTime: String(existing.closeTime || "19:00"),
        graceMinutes: Number(existing.graceMinutes ?? 15),
        autoCheckout: existing.autoCheckout !== false,
      };
    });
  }, [orgId]);

  useEffect(() => {
    if (state.data) {
      setHours(state.data);
      const ref = state.data.find((h) => !h.isClosed) ?? state.data[0];
      if (ref) {
        const g = Number(ref.graceMinutes ?? 15);
        lastSavedGraceRef.current = g;
        setGraceInput(String(g));
      }
    }
  }, [state.data]);

  const refRow = hours.find((h) => !h.isClosed) ?? hours[0];
  const autoCheckoutEnabled = refRow ? refRow.autoCheckout : true;

  const scheduleSummary = useMemo(() => {
    const openDays = hours.filter((h) => !h.isClosed);
    const closedLabels = WEEK_DAYS_ORDERED.filter(
      (d) => hours.find((h) => h.dayOfWeek === d.dayOfWeek)?.isClosed,
    ).map((d) => d.short);
    const firstOpen = openDays[0];
    const timeText = firstOpen
      ? `${formatTime12h(firstOpen.openTime)} – ${formatTime12h(firstOpen.closeTime)}`
      : "No open days";
    const offText =
      closedLabels.length > 0 ? `${closedLabels.join(", ")} off` : "Open daily";
    return `${openDays.length} open days · ${offText} · ${timeText}`;
  }, [hours]);

  const persistAll = async (
    nextHours: OfficeHourRow[],
    successMsg = "Office hours saved.",
  ) => {
    if (!orgId) return;
    setSaving(true);
    try {
      const existingRows = (await OrganizationOfficeHourModel.find({
        where: { organization: orgId },
        limit: { take: 20 },
      }).catch(() => [])) as any[];
      const byDay = new Map<number, number>();
      for (const r of existingRows ?? []) {
        byDay.set(Number(r.dayOfWeek), Number(r.id));
      }

      for (const entry of nextHours) {
        const payload = {
          organization: orgId,
          dayOfWeek: entry.dayOfWeek,
          isClosed: Boolean(entry.isClosed),
          openTime: entry.openTime || "09:00",
          closeTime: entry.closeTime || "19:00",
          graceMinutes: Math.max(0, Math.round(Number(entry.graceMinutes) || 0)),
          autoCheckout: Boolean(entry.autoCheckout),
        };
        const existingId = entry.id ?? byDay.get(entry.dayOfWeek);
        if (existingId && existingId > 0) {
          await OrganizationOfficeHourModel.update({
            where: { id: existingId },
            data: payload,
          });
        } else {
          await OrganizationOfficeHourModel.create({ data: payload });
        }
      }

      await state.reload();
      toast.add({ title: successMsg, type: "success" });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to save office hours.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAutoCheckout = (checked: boolean) => {
    const next = hours.map((row) => ({ ...row, autoCheckout: checked }));
    setHours(next);
    void persistAll(
      next,
      checked ? "Auto check-out enabled." : "Auto check-out disabled.",
    );
  };

  const commitGrace = (raw: string) => {
    if (graceTimerRef.current) {
      clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
    const mins = Math.max(0, Math.round(Number(raw) || 0));
    setGraceInput(String(mins));
    if (mins === lastSavedGraceRef.current) return;
    lastSavedGraceRef.current = mins;
    const next = hours.map((row) => ({ ...row, graceMinutes: mins }));
    setHours(next);
    void persistAll(next, `Grace period updated to ${mins} minutes.`);
  };

  const handleGraceChange = (val: string) => {
    setGraceInput(val);
    if (graceTimerRef.current) clearTimeout(graceTimerRef.current);
    graceTimerRef.current = setTimeout(() => {
      commitGrace(val);
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (graceTimerRef.current) clearTimeout(graceTimerRef.current);
    };
  }, []);

  const openScheduleDrawer = () => {
    setDraftHours(hours.map((h) => ({ ...h })));
    setDrawerOpen(true);
  };

  const updateDraftDay = (
    dayOfWeek: number,
    patch: Partial<OfficeHourRow>,
  ) => {
    setDraftHours((prev) =>
      prev.map((row) =>
        row.dayOfWeek === dayOfWeek ? { ...row, ...patch } : row,
      ),
    );
  };

  const handleApplyFirstOpenToAll = () => {
    const template = draftHours.find((h) => !h.isClosed) ?? draftHours[0];
    if (!template) return;
    setDraftHours((prev) =>
      prev.map((row) =>
        row.isClosed
          ? row
          : {
              ...row,
              openTime: template.openTime,
              closeTime: template.closeTime,
            },
      ),
    );
    toast.add({ title: "Applied timing to all open days.", type: "success" });
  };

  const handleSaveSchedule = async () => {
    await persistAll(draftHours, "Weekly schedule saved.");
    setDrawerOpen(false);
  };

  if (!workspace) return null;
  const isLoading = state.isLoading && !state.data;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Office Hours"
        description="Configure your organization's weekly schedule, late grace period, and automatic check-out."
      />

      {isLoading ? (
        <Card className="py-0">
          <CardContent className="divide-y p-0">
            {/* Row 1 skeleton: Weekly Schedule Setup */}
            <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-56" />
              </div>
              <Skeleton className="h-8 w-36 shrink-0 rounded-md" />
            </div>
            {/* Row 2 skeleton: Auto Check-Out */}
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-72 max-w-[60vw]" />
              </div>
              <Skeleton className="h-5 w-9 shrink-0 rounded-full" />
            </div>
            {/* Row 3 skeleton: Late Grace Period */}
            <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-64 max-w-[60vw]" />
              </div>
              <Skeleton className="h-8 w-28 shrink-0 rounded-md" />
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <CardContent className="divide-y p-0">
            {/* Row 1: Weekly Schedule Drawer Trigger */}
            <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="text-sm font-medium">Weekly Schedule Setup</div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {scheduleSummary}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openScheduleDrawer}
                className="shrink-0 gap-1.5"
              >
                <CalendarClock className="size-3.5" />
                Setup Schedule
                <ChevronRight className="size-3.5 text-muted-foreground" />
              </Button>
            </div>

            {/* Row 2: Auto Check-Out Switch */}
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <div className="text-sm font-medium">Auto Check-Out</div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Automatically check out open attendance entries when the
                  day&apos;s closing time passes.
                </p>
              </div>
              <Switch
                checked={autoCheckoutEnabled}
                disabled={saving}
                onCheckedChange={handleToggleAutoCheckout}
              />
            </div>

            {/* Row 3: Late Grace Period */}
            <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="text-sm font-medium">Late Grace Period</div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Allowed minutes after opening time before an employee is
                  marked as Late.
                </p>
              </div>
              <div className="relative flex shrink-0 items-center">
                <Input
                  type="number"
                  min="0"
                  value={graceInput}
                  disabled={saving}
                  onChange={(e) => handleGraceChange(e.target.value)}
                  onBlur={() => commitGrace(graceInput)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitGrace(graceInput);
                  }}
                  className="h-8 w-28 pr-10 font-mono text-xs"
                />
                <span className="pointer-events-none absolute right-2.5 text-[11px] text-muted-foreground">
                  min
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Right-side Drawer for 7-Day Weekly Schedule */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
        >
          <SheetHeader className="border-b px-5 py-4 pr-12">
            <SheetTitle className="text-base">Weekly Office Schedule</SheetTitle>
            <SheetDescription className="text-xs">
              Set opening and closing times for each day, or toggle Day Off.
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col gap-2.5 p-5">
              <div className="flex items-center justify-end pb-1">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={handleApplyFirstOpenToAll}
                >
                  <Copy className="mr-1.5 size-3" />
                  Apply first open day to all
                </Button>
              </div>

              {WEEK_DAYS_ORDERED.map((d) => {
                const row =
                  draftHours.find((h) => h.dayOfWeek === d.dayOfWeek) ??
                  buildDefaults().find((h) => h.dayOfWeek === d.dayOfWeek)!;
                return (
                  <div
                    key={d.dayOfWeek}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      row.isClosed ? "bg-muted/35" : "bg-card"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{d.label}</span>
                        {row.isClosed && (
                          <Badge variant="secondary" className="text-[10px]">
                            Day Off
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {row.isClosed ? "Closed" : "Open"}
                        </span>
                        <Switch
                          checked={!row.isClosed}
                          onCheckedChange={(checked) =>
                            updateDraftDay(d.dayOfWeek, { isClosed: !checked })
                          }
                        />
                      </div>
                    </div>

                    {!row.isClosed && (
                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] text-muted-foreground">
                            Open Time
                          </span>
                          <TimePicker
                            value={row.openTime}
                            onChange={(val) =>
                              updateDraftDay(d.dayOfWeek, { openTime: val })
                            }
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] text-muted-foreground">
                            Close Time
                          </span>
                          <TimePicker
                            value={row.closeTime}
                            onChange={(val) =>
                              updateDraftDay(d.dayOfWeek, { closeTime: val })
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          <div className="flex items-center justify-end gap-2 border-t px-5 py-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={() => void handleSaveSchedule()}
            >
              {saving ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 size-4" />
              )}
              Save Schedule
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
