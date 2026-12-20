import { useSync } from "xansync";
import { Auth, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  EMPTY_SHIPMENT_META,
  fetchShipmentMeta,
} from "./lib/shipmentData";
import type { ShipmentRow } from "./lib/shipmentUtils";
import { ShipmentDrawer } from "./partials/ShipmentDrawer";
import { shipmentsPermission } from "./permission";

export type ShipmentDrawerActionProps = {
  shipment?: ShipmentRow | null;
  orderId?: number | null;
  branchId?: number | null;
  onDeleted?: (id: number) => void;
};

function GlobalShipmentDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<ShipmentDrawerActionProps, ShipmentRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = props.branchId || props.shipment?.branchId || workspace?.branch.id || 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canDelete = shipmentsPermission.has("delete");

  const metaState = useSync(
    () => fetchShipmentMeta(orgId, branchId || undefined),
    [orgId, branchId],
  );

  if (!workspace || !user) return null;

  return (
    <ShipmentDrawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      shipment={props.shipment ?? null}
      initialOrderId={props.orderId ?? null}
      orgId={orgId}
      branchId={branchId}
      userId={user.id}
      currency={currency}
      meta={metaState.data ?? EMPTY_SHIPMENT_META}
      canDelete={canDelete}
      onSaved={(row) => {
        success(row);
      }}
      onDeleted={(id) => {
        props.onDeleted?.(id);
        close();
      }}
    />
  );
}

export const shipmentDrawers: Record<string, AppDrawerConfig<any, any>> = {
  create: {
    title: "New Shipment",
    permission: "create",
    hideHeader: true,
    showCloseButton: false,
    className: "w-full sm:max-w-[460px]",
    component: GlobalShipmentDrawer,
  },
  view: {
    title: "Shipment Details",
    hideHeader: true,
    showCloseButton: false,
    className: "w-full sm:max-w-[460px]",
    component: GlobalShipmentDrawer,
  },
};
