import { useMemo } from "react";
import { Package } from "lucide-react";
import { useSync } from "xansync";
import type { AppWidgetConfig, AppWidgetContext } from "xanos";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Skeleton,
} from "xanos/ui";
import { ProductModel } from "./db";

function ProductsCatalogWidget({ context }: { context: AppWidgetContext }) {
  const state = useSync(
    async () => {
      if (!context.orgId) return [];
      const rows = (await ProductModel.find({
        where: { organization: context.orgId },
        select: { status: true },
      }).catch(() => [])) as Array<{ status?: string }>;
      return rows ?? [];
    },
    [context.orgId],
  );

  const summary = useMemo(() => {
    const rows = state.data ?? [];
    let active = 0;
    let draft = 0;
    for (const r of rows) {
      if (r.status === "active") active++;
      else if (r.status === "draft") draft++;
    }
    return { total: rows.length, active, draft };
  }, [state.data]);

  return (
    <Card className="h-full gap-1.5 [--card-spacing:--spacing(4)]">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          Active Products
        </CardTitle>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-blue-500/12 text-blue-600 dark:text-blue-400">
          <Package className="size-3.5" />
        </span>
      </CardHeader>
      <CardContent>
        {state.isLoading && !(state.data?.length) ? (
          <Skeleton className="h-7 w-14" />
        ) : (
          <div className="font-mono text-xl font-semibold">
            {summary.active}
          </div>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {summary.total} total · {summary.draft} draft
        </p>
      </CardContent>
    </Card>
  );
}

export const productWidgets: readonly AppWidgetConfig[] = [
  {
    id: "catalog_kpi",
    title: "Active Products",
    description: "Total, active, and draft products in your catalog",
    category: "kpi",
    size: "1/4",
    defaultEnabled: true,
    order: 10,
    permission: "view",
    component: ProductsCatalogWidget,
  },
];
