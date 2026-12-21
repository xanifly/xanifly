import { FileText } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import { Card, CardContent, Skeleton } from "xanos/ui";
import { fetchInvoices, formatMoney } from "./lib/invoiceData";

function UnpaidInvoicesWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () =>
      fetchInvoices({
        orgId: context.orgId,
        branchId: context.branchId,
        docType: "invoice",
      }),
    [context.orgId, context.branchId],
  );
  const unpaid = (state.data ?? []).filter((i) => i.dueAmount > 0 && i.status !== "cancelled");
  const total = unpaid.reduce((s, i) => s + i.dueAmount, 0);

  return (
    <Card className="h-full py-0">
      <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Unpaid Invoices
          </span>
          <span className="flex size-7 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
            <FileText className="size-3.5" />
          </span>
        </div>
        {state.isLoading ? (
          <Skeleton className="h-7 w-28" />
        ) : (
          <div>
            <div className="font-mono text-xl font-bold">
              {formatMoney(total, context.currency)}
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {unpaid.length} invoice{unpaid.length === 1 ? "" : "s"} due
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export const invoiceWidgets: readonly AppWidgetConfig[] = [
  {
    id: "unpaid_invoices_kpi",
    title: "Unpaid Invoices",
    description: "Total receivable balance across open invoices",
    category: "kpi",
    size: "1/4",
    order: 48,
    component: UnpaidInvoicesWidget,
  },
];
