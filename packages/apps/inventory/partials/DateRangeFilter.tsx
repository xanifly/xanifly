import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "xanos/ui";

export type DateRangePreset =
  | "today"
  | "7d"
  | "30d"
  | "month"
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
  if (range.preset === "all" || (!range.from && !range.to)) {
    return "All Time";
  }
  if (range.from && range.to) {
    if (range.from === range.to) {
      return range.preset === "today"
        ? `Today (${formatShortYmd(range.from)})`
        : formatShortYmd(range.from);
    }
    return `${formatShortYmd(range.from)} – ${formatShortYmd(range.to)}`;
  }
  if (range.from) return `From ${formatShortYmd(range.from)}`;
  return `Until ${formatShortYmd(range.to)}`;
}

const PRESETS: { key: Exclude<DateRangePreset, "custom">; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "month", label: "This Month" },
  { key: "all", label: "All Time" },
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DateRangeFilter({
  value,
  onChange,
}: {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const anchor = parseYmd(value.to || value.from) ?? new Date();
    return new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  });
  const [draftStart, setDraftStart] = useState<string>(value.from);
  const [hoverDay, setHoverDay] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraftStart(value.from);
    setHoverDay(null);
    const anchor = parseYmd(value.to || value.from) ?? new Date();
    setViewMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  }, [open, value.from, value.to]);

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: ({ ymd: string; day: number } | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        ymd: toLocalYmd(new Date(year, month, d)),
        day: d,
      });
    }
    return cells;
  }, [viewMonth]);

  const monthTitle = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }).format(viewMonth),
    [viewMonth],
  );

  // Determine highlighted range (live hover preview while picking end date)
  const previewStart = value.from;
  const previewEnd = value.to;
  const pickingEnd = Boolean(draftStart && !value.to);
  const activeRangeStart = pickingEnd
    ? hoverDay && hoverDay < draftStart
      ? hoverDay
      : draftStart
    : previewStart;
  const activeRangeEnd = pickingEnd
    ? hoverDay && hoverDay >= draftStart
      ? hoverDay
      : draftStart
    : previewEnd;

  const todayYmd = toLocalYmd(new Date());

  const handleDayClick = (ymd: string) => {
    if (!pickingEnd) {
      // Starting a new range selection
      setDraftStart(ymd);
      onChange({ preset: "custom", from: ymd, to: "" });
      return;
    }

    const from = ymd < draftStart ? ymd : draftStart;
    const to = ymd < draftStart ? draftStart : ymd;
    setDraftStart("");
    setHoverDay(null);
    onChange({ preset: "custom", from, to });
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
        className="w-auto max-w-[95vw] gap-0 overflow-hidden rounded-xl p-0"
      >
        <div className="flex flex-col sm:flex-row">
          {/* Quick Presets */}
          <div className="flex flex-row flex-wrap gap-1 border-b p-2.5 sm:w-36 sm:flex-col sm:border-r sm:border-b-0">
            <span className="hidden px-2 py-1 text-[11px] font-medium text-muted-foreground sm:block">
              Presets
            </span>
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
                    "rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Interactive Calendar */}
          <div className="flex flex-col gap-2.5 p-3">
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth(
                    (prev) =>
                      new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
                  )
                }
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="text-xs font-semibold">{monthTitle}</span>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label="Next month"
                onClick={() =>
                  setViewMonth(
                    (prev) =>
                      new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
                  )
                }
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center">
              {WEEKDAYS.map((wd) => (
                <span
                  key={wd}
                  className="py-1 text-[11px] font-medium text-muted-foreground"
                >
                  {wd}
                </span>
              ))}

              {calendarDays.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="size-8" />;
                }

                const isStart = activeRangeStart === cell.ymd;
                const isEnd = activeRangeEnd === cell.ymd;
                const isSelected = isStart || isEnd;
                const inRange =
                  Boolean(activeRangeStart && activeRangeEnd) &&
                  cell.ymd > activeRangeStart &&
                  cell.ymd < activeRangeEnd;
                const isToday = cell.ymd === todayYmd;

                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    onClick={() => handleDayClick(cell.ymd)}
                    onMouseEnter={() => {
                      if (pickingEnd) setHoverDay(cell.ymd);
                    }}
                    className={cn(
                      "relative flex size-8 items-center justify-center rounded-md text-xs transition-colors",
                      isSelected
                        ? "bg-primary font-semibold text-primary-foreground"
                        : inRange
                          ? "rounded-none bg-primary/12 text-foreground"
                          : "hover:bg-muted",
                      isToday && !isSelected && "font-semibold ring-1 ring-primary/40",
                    )}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
              <span>
                {pickingEnd
                  ? `Start: ${formatShortYmd(draftStart)} · Pick end date`
                  : value.from && value.to
                    ? `${formatShortYmd(value.from)} – ${formatShortYmd(value.to)}`
                    : "Click a date to filter"}
              </span>
              {value.preset !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(makeDateRangePreset("all"));
                    setOpen(false);
                  }}
                  className="font-medium text-foreground hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
