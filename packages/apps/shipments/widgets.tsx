import { useMemo } from "react";
import { Truck } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "xanos/ui";
import { fetchAllShipmentsSummary } from "./lib/shipmentData";
import { formatMoney } from "./lib/shipmentUtils";

function ShipmentsTransitWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    () =>
      context.orgId
        ? fetchAllShipmentsSummary(
            context.orgId,
            context.branchId ?? undefined,
            context.allowedBranchIds,
          )
        : Promise.resolve([]),
    [context.orgId, context.branchId, context.allowedBranchIds],
  );

  const summary = useMemo(() => {
    const rows = state.data ?? [];
    const active = rows.filter(
      (s) =>
        s.status !== "delivered" &&
        s.status !== "returned" &&
        s.status !== "cancelled",
    );
    return {
      inTransit: active.filter(
        (s) => s.status === "dispatched" || s.status === "in_transit",
      ).length,
      codPending: active.reduce((sum, s) => sum + s.codAmount, 0),
    };
  }, [state.data]);

  return (
    <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          In Transit / COD
        </CardTitle>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-purple-500/12 text-purple-600 dark:text-purple-400">
          <Truck className="size-3.5" />
        </span>
      </CardHeader>
      <CardContent>
        {state.isLoading && !(state.data?.length) ? (
          <Skeleton className="h-7 w-14" />
        ) : (
          <div className="font-mono text-xl font-semibold">
            {summary.inTransit}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          COD {formatMoney(summary.codPending, context.currency)}
        </p>
      </CardContent>
    </Card>
  );
}

export const shipmentWidgets: readonly AppWidgetConfig[] = [
  {
    id: "in_transit_kpi",
    title: "In Transit / COD",
    description: "Active courier parcels and pending COD amount",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 40,
    permission: "view",
    component: ShipmentsTransitWidget,
  },
];
