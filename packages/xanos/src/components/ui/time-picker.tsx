import { useState } from "react";
import { Clock } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export interface TimePickerProps {
  /** 24-hour time string in `"HH:mm"` format (e.g. `"09:00"`, `"19:30"`). */
  value?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  minuteStep?: number;
  id?: string;
}

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

function parse24h(value?: string): {
  hour12: number;
  minute: number;
  period: "AM" | "PM";
  valid: boolean;
} {
  if (!value) return { hour12: 9, minute: 0, period: "AM", valid: false };
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return { hour12: 9, minute: 0, period: "AM", valid: false };
  const h24 = Math.max(0, Math.min(23, Number(match[1])));
  const minute = Math.max(0, Math.min(59, Number(match[2])));
  const period: "AM" | "PM" = h24 >= 12 ? "PM" : "AM";
  const hour12 = h24 % 12 || 12;
  return { hour12, minute, period, valid: true };
}

function to24h(hour12: number, minute: number, period: "AM" | "PM"): string {
  let h24 = hour12 % 12;
  if (period === "PM") h24 += 12;
  return `${String(h24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatDisplay(value?: string): string | null {
  const p = parse24h(value);
  if (!p.valid) return null;
  return `${p.hour12}:${String(p.minute).padStart(2, "0")} ${p.period}`;
}

export function TimePicker({
  value,
  onChange,
  disabled,
  placeholder = "Select time",
  className,
  minuteStep = 5,
  id,
}: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const parsed = parse24h(value);
  const step = Math.max(1, Math.min(30, minuteStep));
  const minutes: number[] = [];
  for (let m = 0; m < 60; m += step) {
    minutes.push(m);
  }
  if (parsed.valid && !minutes.includes(parsed.minute)) {
    minutes.push(parsed.minute);
    minutes.sort((a, b) => a - b);
  }

  const display = formatDisplay(value);

  const apply = (hour12: number, minute: number, period: "AM" | "PM") => {
    onChange(to24h(hour12, minute, period));
  };

  return (
    <div className="block w-full leading-none [&>[data-base-ui-focus-guard]]:hidden">
      <Popover open={open} onOpenChange={setOpen} modal={false}>
        <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            className={cn(
              "h-8 w-full justify-start gap-1.5 bg-background px-2.5 font-mono text-xs font-normal",
              !display && "text-muted-foreground",
              className,
            )}
          />
        }
      >
        <Clock className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{display ?? placeholder}</span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-56 gap-0 p-2 data-open:animate-none data-closed:animate-none"
      >
        <div className="grid grid-cols-3 gap-1.5">
          <div className="flex flex-col gap-0.5">
            <div className="pb-1 text-center text-[10px] font-medium text-muted-foreground">
              Hour
            </div>
            <div className="flex max-h-40 flex-col gap-0.5 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:w-[2px] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/25 hover:[&::-webkit-scrollbar-thumb]:bg-muted-foreground/45 [&::-webkit-scrollbar-track]:bg-transparent">
              {HOURS_12.map((h) => {
                const active = parsed.valid && parsed.hour12 === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => apply(h, parsed.minute, parsed.period)}
                    className={cn(
                      "cursor-pointer rounded-md py-1 text-center font-mono text-xs transition-colors",
                      active
                        ? "bg-primary font-semibold text-primary-foreground"
                        : "hover:bg-muted",
                    )}
                  >
                    {String(h).padStart(2, "0")}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="pb-1 text-center text-[10px] font-medium text-muted-foreground">
              Min
            </div>
            <div className="flex max-h-40 flex-col gap-0.5 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:w-[2px] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/25 hover:[&::-webkit-scrollbar-thumb]:bg-muted-foreground/45 [&::-webkit-scrollbar-track]:bg-transparent">
              {minutes.map((m) => {
                const active = parsed.valid && parsed.minute === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => apply(parsed.hour12, m, parsed.period)}
                    className={cn(
                      "cursor-pointer rounded-md py-1 text-center font-mono text-xs transition-colors",
                      active
                        ? "bg-primary font-semibold text-primary-foreground"
                        : "hover:bg-muted",
                    )}
                  >
                    {String(m).padStart(2, "0")}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="pb-1 text-center text-[10px] font-medium text-muted-foreground">
              AM/PM
            </div>
            <div className="flex flex-col gap-1">
              {(["AM", "PM"] as const).map((p) => {
                const active = parsed.valid && parsed.period === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => apply(parsed.hour12, parsed.minute, p)}
                    className={cn(
                      "cursor-pointer rounded-md py-1.5 text-center text-xs font-medium transition-colors",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "border border-transparent hover:bg-muted",
                    )}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between border-t pt-2">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              const now = new Date();
              onChange(
                `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
              );
              setOpen(false);
            }}
          >
            Now
          </Button>
          <Button type="button" size="xs" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
      </Popover>
    </div>
  );
}
