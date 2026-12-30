import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "./button";

export type CalendarProps = {
  mode?: "day" | "month";
  selected?: Date;
  onSelect?: (date: Date | undefined) => void;
  defaultMonth?: Date;
  disabled?: (date: Date) => boolean;
  className?: string;
  showTodayButton?: boolean;
};

type CalendarView = "days" | "months" | "years";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function isSameDay(a?: Date, b?: Date): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function Calendar({
  mode = "day",
  selected,
  onSelect,
  defaultMonth,
  disabled,
  className,
  showTodayButton = true,
}: CalendarProps) {
  const today = React.useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [view, setView] = React.useState<CalendarView>(
    mode === "month" ? "months" : "days",
  );
  const [viewDate, setViewDate] = React.useState<Date>(() => {
    const base = selected ?? defaultMonth ?? today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  React.useEffect(() => {
    if (selected) {
      setViewDate(new Date(selected.getFullYear(), selected.getMonth(), 1));
    }
  }, [selected?.getFullYear(), selected?.getMonth()]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const decadeStart = Math.floor(year / 12) * 12;

  const days = React.useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: Array<{ date: Date; outside: boolean }> = [];
    for (let i = firstDay - 1; i >= 0; i--) {
      cells.push({
        date: new Date(year, month - 1, prevMonthDays - i),
        outside: true,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        date: new Date(year, month, d),
        outside: false,
      });
    }
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      cells.push({
        date: new Date(year, month + 1, d),
        outside: true,
      });
    }
    return cells;
  }, [year, month]);

  const monthLabel = viewDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const handlePrev = () => {
    if (view === "days") setViewDate(new Date(year, month - 1, 1));
    else if (view === "months") setViewDate(new Date(year - 1, month, 1));
    else setViewDate(new Date(year - 12, month, 1));
  };

  const handleNext = () => {
    if (view === "days") setViewDate(new Date(year, month + 1, 1));
    else if (view === "months") setViewDate(new Date(year + 1, month, 1));
    else setViewDate(new Date(year + 12, month, 1));
  };

  const handleHeaderClick = () => {
    if (view === "days") setView("years");
    else if (view === "months") setView("years");
    else setView(mode === "month" ? "months" : "days");
  };

  const headerLabel =
    view === "days"
      ? monthLabel
      : view === "months"
        ? String(year)
        : `${decadeStart} – ${decadeStart + 11}`;

  return (
    <div
      data-slot="calendar"
      className={cn("w-64 select-none p-2", className)}
    >
      <div className="mb-2 flex items-center justify-between gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Previous"
          onClick={handlePrev}
        >
          <ChevronLeft className="size-4" />
        </Button>

        <button
          type="button"
          onClick={handleHeaderClick}
          className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          {headerLabel}
        </button>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Next"
          onClick={handleNext}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      {view === "years" && (
        <div className="grid grid-cols-3 gap-1 py-1">
          {Array.from({ length: 12 }, (_, idx) => {
            const y = decadeStart + idx;
            const isActive = y === year;
            const isCurrent = y === today.getFullYear();
            return (
              <button
                key={y}
                type="button"
                onClick={() => {
                  setViewDate(new Date(y, month, 1));
                  setView("months");
                }}
                className={cn(
                  "flex h-9 items-center justify-center rounded-md text-xs tabular-nums transition-colors",
                  "hover:bg-accent hover:text-accent-foreground",
                  isCurrent && !isActive && "bg-accent/60 font-semibold text-accent-foreground",
                  isActive &&
                    "bg-primary font-semibold text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                )}
              >
                {y}
              </button>
            );
          })}
        </div>
      )}

      {view === "months" && (
        <div className="grid grid-cols-3 gap-1 py-1">
          {MONTHS.map((label, idx) => {
            const isActive =
              mode === "month"
                ? Boolean(
                    selected &&
                      selected.getFullYear() === year &&
                      selected.getMonth() === idx,
                  )
                : idx === month;
            const isCurrent =
              idx === today.getMonth() && year === today.getFullYear();
            const monthDate = new Date(year, idx, 1);
            const isDisabled =
              mode === "month" ? (disabled?.(monthDate) ?? false) : false;
            return (
              <button
                key={label}
                type="button"
                disabled={isDisabled}
                onClick={() => {
                  setViewDate(monthDate);
                  if (mode === "month") {
                    onSelect?.(monthDate);
                  } else {
                    setView("days");
                  }
                }}
                className={cn(
                  "flex h-9 items-center justify-center rounded-md text-xs transition-colors",
                  "hover:bg-accent hover:text-accent-foreground",
                  isCurrent &&
                    !isActive &&
                    "bg-accent/60 font-semibold text-accent-foreground",
                  isActive &&
                    "bg-primary font-semibold text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                  isDisabled && "pointer-events-none opacity-40",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {view === "days" && (
        <>
          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="py-1 text-[10px] font-medium text-muted-foreground"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {days.map(({ date, outside }) => {
              const isSelected = isSameDay(date, selected);
              const isToday = isSameDay(date, today);
              const isDisabled = disabled?.(date) ?? false;

              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onSelect?.(date)}
                  className={cn(
                    "flex h-8 w-full items-center justify-center rounded-md text-xs transition-colors",
                    "hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                    outside && "text-muted-foreground/45",
                    isToday &&
                      !isSelected &&
                      "bg-accent/60 font-semibold text-accent-foreground",
                    isSelected &&
                      "bg-primary font-semibold text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                    isDisabled && "pointer-events-none opacity-40",
                  )}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </>
      )}

      {showTodayButton && (
        <div className="mt-2 space-y-1.5 border-t pt-2">
          <div className="flex flex-wrap items-center gap-1">
            {mode === "month" ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    const target = new Date(
                      today.getFullYear(),
                      today.getMonth() - 1,
                      1,
                    );
                    setViewDate(target);
                    setView("months");
                    onSelect?.(target);
                  }}
                >
                  Last Month
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    const target = new Date(
                      today.getFullYear(),
                      today.getMonth(),
                      1,
                    );
                    setViewDate(target);
                    setView("months");
                    onSelect?.(target);
                  }}
                >
                  This Month
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    const target = new Date(
                      today.getFullYear(),
                      today.getMonth() + 1,
                      1,
                    );
                    setViewDate(target);
                    setView("months");
                    onSelect?.(target);
                  }}
                >
                  Next
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    setViewDate(
                      new Date(today.getFullYear(), today.getMonth(), 1),
                    );
                    setView("days");
                    onSelect?.(today);
                  }}
                >
                  Today
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    const target = new Date(
                      today.getFullYear(),
                      today.getMonth(),
                      today.getDate() + 1,
                    );
                    setViewDate(
                      new Date(target.getFullYear(), target.getMonth(), 1),
                    );
                    setView("days");
                    onSelect?.(target);
                  }}
                >
                  Tomorrow
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    const target = new Date(
                      today.getFullYear(),
                      today.getMonth(),
                      today.getDate() + 7,
                    );
                    setViewDate(
                      new Date(target.getFullYear(), target.getMonth(), 1),
                    );
                    setView("days");
                    onSelect?.(target);
                  }}
                >
                  +7d
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    const target = new Date(
                      today.getFullYear(),
                      today.getMonth(),
                      today.getDate() + 30,
                    );
                    setViewDate(
                      new Date(target.getFullYear(), target.getMonth(), 1),
                    );
                    setView("days");
                    onSelect?.(target);
                  }}
                >
                  +30d
                </Button>
              </>
            )}
          </div>
          {selected && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-6 w-full text-[11px] text-muted-foreground hover:text-destructive"
              onClick={() => onSelect?.(undefined)}
            >
              Clear
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export { Calendar };
