import { useCallback } from "react";
import { Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { TasksListView, type TaskEntityInfo } from "@xanos/tasks/list";
import { OrderModel } from "../../db";

export default function OrderTasksPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const resolveEntityLabels = useCallback(
    async (tasks: any[]): Promise<Map<number, TaskEntityInfo>> => {
      const result = new Map<number, TaskEntityInfo>();
      if (!orgId) return result;

      const orderIds = Array.from(
        new Set(
          tasks
            .map((t) => Number(t.entityId ?? 0))
            .filter((id) => Number.isFinite(id) && id > 0),
        ),
      );
      if (orderIds.length === 0) return result;

      const rows = (await OrderModel.find({
        where: {
          organization: orgId,
          id: { in: orderIds },
        },
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
        },
      }).catch(() => [])) as Array<{
        id?: number;
        orderNumber?: string;
        customerName?: string | null;
      }>;

      const orderMap = new Map<
        number,
        { id: number; orderNumber: string; customerName: string | null }
      >();
      for (const r of rows ?? []) {
        const id = Number(r.id ?? 0);
        if (!id) continue;
        orderMap.set(id, {
          id,
          orderNumber: String(r.orderNumber || `#${id}`),
          customerName: r.customerName ? String(r.customerName) : null,
        });
      }

      for (const t of tasks) {
        const taskId = Number(t.id ?? 0);
        const orderId = Number(t.entityId ?? 0);
        const order = orderMap.get(orderId);
        if (!taskId || !order) continue;
        result.set(taskId, {
          label: order.orderNumber,
          subtitle: order.customerName,
          copyValue: order.orderNumber,
          onClick: () => {
            Drawer.open("orders:view", { orderId: order.id });
          },
        });
      }

      return result;
    },
    [orgId],
  );

  return (
    <TasksListView
      mode="all"
      lockedSourceApp="orders"
      title="Order Tasks"
      description="Follow-up tasks linked to customer orders."
      entityColumnTitle="Order"
      resolveEntityLabels={resolveEntityLabels}
    />
  );
}
