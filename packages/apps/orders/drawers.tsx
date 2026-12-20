import { useSync } from "xansync";
import { Auth, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { EMPTY_ORDER_META, fetchOrderMeta } from "./lib/orderData";
import type { OrderRow } from "./lib/orderUtils";
import { OrderDetailDrawer } from "./partials/OrderDetailDrawer";
import { OrderDrawer } from "./partials/OrderDrawer";
import { ordersPermission } from "./permission";

export type CreateOrderDrawerProps = {
  branchId?: number;
};

export type ViewOrderDrawerProps = {
  order: OrderRow;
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
  if (!workspace || !user) return null;

  const canManage = ordersPermission.has("manage");
  const canCancel = ordersPermission.has("cancel");
  const canDelete = ordersPermission.has("delete");

  return (
    <OrderDetailDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      order={props.order}
      orgId={workspace.org.id}
      orgName={workspace.org.name}
      branchName={props.branchName ?? workspace.branch.name}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      canManage={canManage}
      canCancel={canCancel}
      canDelete={canDelete}
      onUpdated={(updated) => {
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
