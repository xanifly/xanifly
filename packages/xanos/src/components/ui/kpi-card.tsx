import * as React from "react";
import { cn } from "cn";
import { Card, CardContent, CardHeader, CardTitle } from "./card";
import { CardSparkline } from "./card-sparkline";
import { Skeleton } from "./skeleton";

export type KpiCardTone =
  | "teal"
  | "sky"
  | "violet"
  | "emerald"
  | "amber"
  | "orange"
  | "rose"
  | "slate";

const TONE_STYLES: Record<
  KpiCardTone,
  { iconBg: string; sparkColor: string; valueColor: string }
> = {
  teal: {
    iconBg: "bg-teal-500/12 text-teal-600 dark:text-teal-400",
    sparkColor: "var(--chart-1)",
    valueColor: "",
  },
  sky: {
    iconBg: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    sparkColor: "var(--chart-1)",
    valueColor: "",
  },
  violet: {
    iconBg: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
    sparkColor: "var(--chart-4)",
    valueColor: "text-violet-600 dark:text-violet-400",
  },
  emerald: {
    iconBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    sparkColor: "var(--chart-2)",
    valueColor: "text-emerald-600 dark:text-emerald-400",
  },
  amber: {
    iconBg: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    sparkColor: "var(--chart-3)",
    valueColor: "text-amber-600 dark:text-amber-400",
  },
  orange: {
    iconBg: "bg-orange-500/12 text-orange-600 dark:text-orange-400",
    sparkColor: "var(--chart-3)",
    valueColor: "text-orange-600 dark:text-orange-400",
  },
  rose: {
    iconBg: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    sparkColor: "var(--chart-5)",
    valueColor: "text-rose-600 dark:text-rose-400",
  },
  slate: {
    iconBg: "bg-slate-500/12 text-slate-600 dark:text-slate-400",
    sparkColor: "var(--chart-1)",
    valueColor: "",
  },
};

export type KpiCardProps = {
  title: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  tone?: KpiCardTone;
  tintValue?: boolean;
  sparkline?: readonly number[];
  sparklineColor?: string;
  isLoading?: boolean;
  onClick?: () => void;
  className?: string;
  valueClassName?: string;
};

export function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "teal",
  tintValue = false,
  sparkline,
  sparklineColor,
  isLoading = false,
  onClick,
  className,
  valueClassName,
}: KpiCardProps) {
  const styles = TONE_STYLES[tone];
  const hasSparkline = Array.isArray(sparkline) && sparkline.length > 0;
  const interactive = Boolean(onClick);

  return (
    <Card
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={cn(
        "relative gap-1.5 [--card-spacing:--spacing(3.5)] sm:gap-2 sm:[--card-spacing:--spacing(5)]",
        hasSparkline ? "pb-6 sm:pb-7" : "",
        interactive && "cursor-pointer transition-colors hover:ring-foreground/15",
        className,
      )}
    >
      <CardHeader className="relative z-10 flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full sm:size-8",
            styles.iconBg,
          )}
        >
          <Icon className="size-3.5 sm:size-4" />
        </span>
      </CardHeader>
      <CardContent className="relative z-10">
        {isLoading ? (
          <Skeleton className="h-6 w-16 sm:h-7 sm:w-20" />
        ) : (
          <div
            className={cn(
              "font-mono text-base font-semibold tracking-tight sm:text-xl",
              tintValue && styles.valueColor,
              valueClassName,
            )}
          >
            {value}
          </div>
        )}
        {subtitle !== undefined && (
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
            {subtitle}
          </p>
        )}
      </CardContent>
      {!isLoading && hasSparkline && (
        <CardSparkline
          values={[...sparkline]}
          color={sparklineColor ?? styles.sparkColor}
        />
      )}
    </Card>
  );
}
