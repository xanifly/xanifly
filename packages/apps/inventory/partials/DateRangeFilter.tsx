import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "cn";
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "xanos/ui";

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "month"
  | "last_month"
  | "all"
  | "custom";

export type DateRangeValue = {
  preset: DateRangePreset;
  from: string;
  to: string;
};

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseYmd(ymd: string): Date | null {
  if (!ymd) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function makeDateRangePreset(preset: DateRangePreset): DateRangeValue {
  const now = new Date();
  const today = toLocalYmd(now);

  if (preset === "today") {
    return { preset: "today", from: today, to: today };
  }
  if (preset === "yesterday") {
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const ymd = toLocalYmd(yest);
    return { preset: "yesterday", from: ymd, to: ymd };
  }
  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { preset: "7d", from: toLocalYmd(start), to: today };
  }
  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { preset: "30d", from: toLocalYmd(start), to: today };
  }
  if (preset === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { preset: "month", from: toLocalYmd(start), to: today };
  }
  if (preset === "last_month") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return {
      preset: "last_month",
      from: toLocalYmd(start),
      to: toLocalYmd(end),
    };
  }
  return { preset: "all", from: "", to: "" };
}

function formatShortYmd(ymd: string): string {
  const date = parseYmd(ymd);
  if (!date) return ymd;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatDateRangeLabel(range: DateRangeValue): string {
  if (range.preset === "today") {
    return range.from ? `Today · ${formatShortYmd(range.from)}` : "Today";
  }
  if (range.preset === "yesterday") {
    return range.from
      ? `Yesterday · ${formatShortYmd(range.from)}`
      : "Yesterday";
  }
  if (range.preset === "7d") return "Last 7 Days";
  if (range.preset === "30d") return "Last 30 Days";
  if (range.preset === "month") return "This Month";
  if (range.preset === "last_month") return "Last Month";
  if (range.preset === "all" || (!range.from && !range.to)) {
    return "All Time";
  }
  if (range.from && range.to) {
    return range.from === range.to
      ? formatShortYmd(range.from)
      : `${formatShortYmd(range.from)} – ${formatShortYmd(range.to)}`;
  }
  if (range.from) return `From ${formatShortYmd(range.from)}`;
  return `Until ${formatShortYmd(range.to)}`;
}

const PRESETS: { key: Exclude<DateRangePreset, "custom">; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "all", label: "All Time" },
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function buildMonthCells(monthDate: Date): ({ ymd: string; day: number } | null)[] {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: ({ ymd: string; day: number } | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ ymd: toLocalYmd(new Date(year, month, d)), day: d });
  }
  return cells;
}

function MonthGrid({
  monthDate,
  rangeStart,
  rangeEnd,
  todayYmd,
  onSelectDay,
  onHoverDay,
}: {
  monthDate: Date;
  rangeStart: string;
  rangeEnd: string;
  todayYmd: string;
  onSelectDay: (ymd: string) => void;
  onHoverDay: (ymd: string) => void;
}) {
  const cells = useMemo(() => buildMonthCells(monthDate), [monthDate]);

  return (
    <div className="grid grid-cols-7 gap-y-0.5 text-center">
      {WEEKDAYS.map((wd) => (
        <span
          key={wd}
          className="py-1 text-[11px] font-medium text-muted-foreground"
        >
          {wd}
        </span>
      ))}

      {cells.map((cell, idx) => {
        if (!cell) {
          return <div key={`empty-${idx}`} className="size-8" />;
        }

        const isStart = rangeStart === cell.ymd;
        const isEnd = rangeEnd === cell.ymd;
        const isSelected = isStart || isEnd;
        const inRange =
          Boolean(rangeStart && rangeEnd) &&
          cell.ymd > rangeStart &&
          cell.ymd < rangeEnd;
        const isToday = cell.ymd === todayYmd;

        return (
          <button
            key={cell.ymd}
            type="button"
            onClick={() => onSelectDay(cell.ymd)}
            onMouseEnter={() => onHoverDay(cell.ymd)}
            className={cn(
              "relative flex size-8 items-center justify-center text-xs transition-colors",
              isStart && isEnd
                ? "rounded-md bg-primary font-semibold text-primary-foreground"
                : isStart
                  ? "rounded-l-md bg-primary font-semibold text-primary-foreground"
                  : isEnd
                    ? "rounded-r-md bg-primary font-semibold text-primary-foreground"
                    : inRange
                      ? "rounded-none bg-primary/12 text-foreground"
                      : "rounded-md hover:bg-muted",
              isToday && !isSelected && "font-semibold ring-1 ring-primary/40",
            )}
          >
            {cell.day}
          </button>
        );
      })}
    </div>
  );
}

export function DateRangeFilter({
  value,
  onChange,
}: {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [leftMonth, setLeftMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() - 1, 1);
  });
  const [draftFrom, setDraftFrom] = useState<string>(value.from);
  const [draftTo, setDraftTo] = useState<string>(value.to);
  const [hoverDay, setHoverDay] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setShowCustom(false);
    setDraftFrom(value.from);
    setDraftTo(value.to);
    setHoverDay(null);

    const endAnchor = parseYmd(value.to) ?? new Date();
    const startAnchor = parseYmd(value.from);
    if (
      startAnchor &&
      (startAnchor.getFullYear() !== endAnchor.getFullYear() ||
        startAnchor.getMonth() !== endAnchor.getMonth())
    ) {
      setLeftMonth(
        new Date(startAnchor.getFullYear(), startAnchor.getMonth(), 1),
      );
    } else {
      // Show previous month on left and active/current month on right
      setLeftMonth(
        new Date(endAnchor.getFullYear(), endAnchor.getMonth() - 1, 1),
      );
    }
  }, [open, value.from, value.to]);

  const rightMonth = useMemo(
    () => new Date(leftMonth.getFullYear(), leftMonth.getMonth() + 1, 1),
    [leftMonth],
  );

  const monthTitleFmt = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }),
    [],
  );

  const pickingEnd = Boolean(draftFrom && !draftTo);
  const activeStart = pickingEnd
    ? hoverDay && hoverDay < draftFrom
      ? hoverDay
      : draftFrom
    : draftFrom;
  const activeEnd = pickingEnd
    ? hoverDay && hoverDay >= draftFrom
      ? hoverDay
      : draftFrom
    : draftTo;

  const todayYmd = toLocalYmd(new Date());

  const handleDayClick = (ymd: string) => {
    if (!pickingEnd) {
      setDraftFrom(ymd);
      setDraftTo("");
      setHoverDay(null);
      return;
    }

    const from = ymd < draftFrom ? ymd : draftFrom;
    const to = ymd < draftFrom ? draftFrom : ymd;
    setDraftFrom(from);
    setDraftTo(to);
    setHoverDay(null);
  };

  const handleApplyCustom = () => {
    if (!draftFrom) return;
    onChange({
      preset: "custom",
      from: draftFrom,
      to: draftTo || draftFrom,
    });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button type="button" size="sm" variant="outline" className="gap-1.5" />
        }
      >
        <CalendarDays className="size-3.5 text-muted-foreground" />
        <span>{formatDateRangeLabel(value)}</span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className={cn(
          "gap-0 overflow-hidden rounded-xl p-0",
          showCustom ? "w-auto max-w-[95vw]" : "w-48",
        )}
      >
        {!showCustom ? (
          /* Clean Preset Menu */
          <div className="flex w-full flex-col gap-0.5 p-1.5">
            {PRESETS.map((p) => {
              const active = value.preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    onChange(makeDateRangePreset(p.key));
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-foreground/85 hover:bg-muted hover:text-foreground",
                  )}
                >
                  <span>{p.label}</span>
                  {active && <Check className="size-3.5 shrink-0" />}
                </button>
              );
            })}

            <div className="my-1 border-t" />

            <button
              type="button"
              onClick={() => setShowCustom(true)}
              className={cn(
                "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                value.preset === "custom"
                  ? "bg-primary/10 text-primary"
                  : "text-foreground/85 hover:bg-muted hover:text-foreground",
              )}
            >
              <span className="flex items-center gap-1.5">
                <CalendarRange className="size-3.5 shrink-0" />
                Custom Range
              </span>
              <ChevronRight className="size-3.5 shrink-0 opacity-75" />
            </button>
          </div>
        ) : (
          /* Side-by-Side Dual Calendar (No Sidebar) */
          <div className="flex flex-col gap-3 p-3.5">
            <div className="flex items-center justify-between gap-4">
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Previous month"
                onClick={() =>
                  setLeftMonth(
                    (prev) =>
                      new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
                  )
                }
              >
                <ChevronLeft className="size-4" />
              </Button>

              <div className="grid flex-1 grid-cols-1 gap-6 text-center sm:grid-cols-2">
                <span className="text-xs font-semibold">
                  {monthTitleFmt.format(leftMonth)}
                </span>
                <span className="hidden text-xs font-semibold sm:block">
                  {monthTitleFmt.format(rightMonth)}
                </span>
              </div>

              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Next month"
                onClick={() =>
                  setLeftMonth(
                    (prev) =>
                      new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
                  )
                }
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <MonthGrid
                monthDate={leftMonth}
                rangeStart={activeStart}
                rangeEnd={activeEnd}
                todayYmd={todayYmd}
                onSelectDay={handleDayClick}
                onHoverDay={(ymd) => {
                  if (pickingEnd) setHoverDay(ymd);
                }}
              />

              <div className="hidden sm:block">
                <MonthGrid
                  monthDate={rightMonth}
                  rangeStart={activeStart}
                  rangeEnd={activeEnd}
                  todayYmd={todayYmd}
                  onSelectDay={handleDayClick}
                  onHoverDay={(ymd) => {
                    if (pickingEnd) setHoverDay(ymd);
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="-ml-1.5 h-7 gap-1 px-2 text-xs text-muted-foreground"
                  onClick={() => setShowCustom(false)}
                >
                  <ArrowLeft className="size-3" />
                  Presets
                </Button>
                <span className="text-xs text-muted-foreground">
                  {pickingEnd
                    ? `Start: ${formatShortYmd(draftFrom)} → End date`
                    : draftFrom && draftTo
                      ? `${formatShortYmd(draftFrom)} – ${formatShortYmd(draftTo)}`
                      : "Pick start date"}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!draftFrom}
                  onClick={handleApplyCustom}
                >
                  Apply
                </Button>
              </div>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
