import * as React from "react";
import { Calendar as CalendarIcon, X } from "lucide-react";
import { cn } from "cn";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

export type CalendarInputProps = {
  value: string;
  onChange: (value: string) => void;
  mode?: "day" | "month";
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  disabledDate?: (date: Date) => boolean;
  showTodayButton?: boolean;
  align?: "start" | "center" | "end";
  size?: "sm" | "default";
  variant?: "outline" | "ghost";
  className?: string;
  id?: string;
  "aria-label"?: string;
};

function parseValue(value: string, mode: "day" | "month"): Date | undefined {
  if (!value) return undefined;
  if (mode === "month") {
    const match = /^(\d{4})-(\d{2})$/.exec(value);
    if (!match) return undefined;
    const d = new Date(Number(match[1]), Number(match[2]) - 1, 1);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatValue(date: Date, mode: "day" | "month"): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  if (mode === "month") return `${y}-${m}`;
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplay(date: Date, mode: "day" | "month"): string {
  if (mode === "month") {
    return date.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }
  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function CalendarInput({
  value,
  onChange,
  mode = "day",
  placeholder,
  clearable,
  disabled = false,
  disabledDate,
  showTodayButton = true,
  align = "start",
  size = "default",
  variant = "outline",
  className,
  id,
  "aria-label": ariaLabel,
}: CalendarInputProps) {
  const [open, setOpen] = React.useState(false);
  const selected = React.useMemo(() => parseValue(value, mode), [value, mode]);
  const isClearable = clearable ?? false;
  const showClear = isClearable && Boolean(selected) && !disabled;
  const resolvedPlaceholder =
    placeholder ?? (mode === "month" ? "Select month" : "Select date");

  return (
    <div className={size === "sm" ? "inline-flex" : "w-full"}>
      <Popover open={open} onOpenChange={setOpen} modal={false}>
        <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant={variant}
            size={size}
            disabled={disabled}
            aria-label={ariaLabel}
            className={cn(
              "group justify-between px-3 text-left font-normal",
              size === "sm" ? "h-8 text-xs" : "h-9 w-full text-sm",
              variant === "outline" && "shadow-xs",
              className,
            )}
          >
            <span
              className={cn(
                "truncate",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {selected ? formatDisplay(selected, mode) : resolvedPlaceholder}
            </span>
            <span className="ml-2 flex size-4 shrink-0 items-center justify-center">
              {showClear && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Clear date"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onChange("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      e.preventDefault();
                      onChange("");
                    }
                  }}
                  className="hidden size-4 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground group-hover:flex"
                >
                  <X className="size-3.5" />
                </span>
              )}
              <CalendarIcon
                className={cn(
                  "size-4 text-muted-foreground",
                  showClear && "group-hover:hidden",
                )}
              />
            </span>
          </Button>
        }
      />
      <PopoverContent align={align} className="w-auto gap-0 p-0">
        <Calendar
          mode={mode}
          selected={selected}
          defaultMonth={selected}
          disabled={disabledDate}
          showTodayButton={showTodayButton}
          onSelect={(d) => {
            onChange(d ? formatValue(d, mode) : "");
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
    </div>
  );
}

export { CalendarInput };
