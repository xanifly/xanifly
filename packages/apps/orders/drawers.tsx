import { useEffect, useState } from "react";
import { useSync } from "xansync";
import { Auth, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { OrderModel, type OrderSource } from "./db";
import { EMPTY_ORDER_META, fetchOrderMeta } from "./lib/orderData";
import {
  mapOrderRow,
  type OrderCustomerOption,
  type OrderRow,
} from "./lib/orderUtils";
import { OrderDetailDrawer } from "./partials/OrderDetailDrawer";
import { OrderDrawer } from "./partials/OrderDrawer";
import { ordersPermission } from "./permission";

export type CreateOrderDrawerProps = {
  branchId?: number;
  initialCustomer?: OrderCustomerOption | null;
  initialCustomerId?: number | null;
  initialSource?: OrderSource;
};

export type ViewOrderDrawerProps = {
  order?: OrderRow | null;
  orderId?: number;
  orderNumber?: string;
  branchName?: string;
  onUpdated?: (order: OrderRow) => void;
  onDeleted?: (orderId: number) => void;
};

function GlobalOrderCreateDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<CreateOrderDrawerProps, OrderRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = props.branchId || workspace?.branch.id || 0;

  const metaState = useSync(
    () => fetchOrderMeta(orgId, branchId),
    [orgId, branchId],
  );

  if (!workspace || !user) return null;

  return (
    <OrderDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      orgId={orgId}
      branchId={branchId}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      meta={metaState.data ?? EMPTY_ORDER_META}
      initialCustomer={props.initialCustomer ?? null}
      initialCustomerId={props.initialCustomerId ?? null}
      initialSource={props.initialSource}
      onSaved={(order) => {
        success(order);
      }}
    />
  );
}

function GlobalOrderViewDrawer({
  open,
  props,
  close,
}: AppDrawerComponentProps<ViewOrderDrawerProps, OrderRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const lookupState = useSync(async () => {
    if (props.order || !orgId) return null;
    if (props.orderId && props.orderId > 0) {
      const row = await OrderModel.findOne({
        where: { id: props.orderId, organization: orgId },
      });
      return row ? mapOrderRow(row) : null;
    }
    const num = String(props.orderNumber ?? "").trim();
    if (num) {
      const row = await OrderModel.findOne({
        where: { orderNumber: num, organization: orgId },
      });
      return row ? mapOrderRow(row) : null;
    }
    return null;
  }, [orgId, props.order?.id, props.orderId, props.orderNumber]);

  const [localOrder, setLocalOrder] = useState<OrderRow | null>(null);

  useEffect(() => {
    setLocalOrder(null);
  }, [props.order?.id, props.orderId, props.orderNumber, open]);

  const baseOrder = props.order ?? lookupState.data ?? null;
  const resolvedOrder =
    localOrder && baseOrder && localOrder.id === baseOrder.id
      ? localOrder
      : baseOrder;
  if (!workspace || !user || !resolvedOrder) return null;

  const canManage = ordersPermission.has("manage");
  const canCancel = ordersPermission.has("cancel");
  const canDelete = ordersPermission.has("delete");

  return (
    <OrderDetailDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      order={resolvedOrder}
      orgId={workspace.org.id}
      orgName={workspace.org.name}
      branchName={props.branchName ?? workspace.branch.name}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      canManage={canManage}
      canCancel={canCancel}
      canDelete={canDelete}
      onUpdated={(updated) => {
        setLocalOrder(updated);
        props.onUpdated?.(updated);
      }}
      onDeleted={(orderId) => {
        props.onDeleted?.(orderId);
        close();
      }}
    />
  );
}

export const orderDrawers: Record<string, AppDrawerConfig<any, any>> = {
  create: {
    title: "New Order",
    permission: "create",
    hideHeader: true,
    showCloseButton: false,
    className: "w-full sm:max-w-[420px]",
    component: GlobalOrderCreateDrawer,
  },
  view: {
    title: "Order Details",
    hideHeader: true,
    className: "w-full sm:max-w-[480px]",
    component: GlobalOrderViewDrawer,
  },
};
