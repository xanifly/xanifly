import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "./button";

export type CalendarProps = {
  selected?: Date;
  onSelect?: (date: Date | undefined) => void;
  defaultMonth?: Date;
  disabled?: (date: Date) => boolean;
  className?: string;
  showTodayButton?: boolean;
};

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function isSameDay(a?: Date, b?: Date): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function Calendar({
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
          aria-label="Previous month"
          onClick={() => setViewDate(new Date(year, month - 1, 1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <div className="text-xs font-semibold">{monthLabel}</div>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Next month"
          onClick={() => setViewDate(new Date(year, month + 1, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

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
                isToday && !isSelected && "bg-accent/60 font-semibold text-accent-foreground",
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

      {showTodayButton && (
        <div className="mt-2 border-t pt-2">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="w-full text-[11px]"
            onClick={() => {
              setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
              onSelect?.(today);
            }}
          >
            Today
          </Button>
        </div>
      )}
    </div>
  );
}

export { Calendar };
