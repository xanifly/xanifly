import { ShieldCheck } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import { Skeleton } from "xanos/ui";
import { WarrantyClaimModel, type WarrantyStatus } from "./db";
import { isWarrantyClosed, isWarrantyOverdue } from "./lib/warrantyUtils";

function WarrantySummaryWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(async () => {
    if (!context.orgId) {
      return { active: 0, overdue: 0, withSupplier: 0, closed: 0 };
    }
    const rows = (await WarrantyClaimModel.find({
      where: {
        organization: context.orgId,
        ...(context.branchId ? { branch: context.branchId } : {}),
      },
      select: {
        status: true,
        direction: true,
        expectedReturnDate: true,
      },
      limit: { take: 500 },
      cache: true,
    }).catch(() => [])) as any[];

    let active = 0;
    let overdue = 0;
    let withSupplier = 0;
    let closed = 0;

    for (const r of rows ?? []) {
      const status = r.status as WarrantyStatus;
      if (isWarrantyClosed(status)) {
        closed += 1;
      } else {
        active += 1;
        if (r.direction === "supplier_send" || status === "sent_to_supplier") {
          withSupplier += 1;
        }
        if (isWarrantyOverdue(String(r.expectedReturnDate ?? ""), status)) {
          overdue += 1;
        }
      }
    }
    return { active, overdue, withSupplier, closed };
  }, [context.orgId, context.branchId]);

  const isLoading = state.isLoading && !state.data;
  const d = state.data ?? { active: 0, overdue: 0, withSupplier: 0, closed: 0 };

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-3 overflow-hidden rounded-xl border bg-card p-4">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <span className="text-sm font-semibold">Warranty Claims</span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400">
          <ShieldCheck className="size-4" />
        </span>
      </div>
      <div>
        {isLoading ? (
          <Skeleton className="h-7 w-16" />
        ) : (
          <div className="font-mono text-2xl font-bold">{d.active}</div>
        )}
        <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
          <span className="text-rose-600 dark:text-rose-400">
            Overdue: {d.overdue}
          </span>
          <span className="text-violet-600 dark:text-violet-400">
            Supplier: {d.withSupplier}
          </span>
          <span className="text-emerald-600 dark:text-emerald-400">
            Closed: {d.closed}
          </span>
        </div>
      </div>
    </div>
  );
}

export const warrantyWidgets: readonly AppWidgetConfig[] = [
  {
    id: "warranty:summary",
    title: "Warranty Claims",
    description: "Active, overdue, and supplier-held warranty claims summary.",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 65,
    permission: "warranty:view",
    component: WarrantySummaryWidget,
  },
];
