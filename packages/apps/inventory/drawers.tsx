import { useSync } from "xansync";
import { Auth, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  EMPTY_INVENTORY_META,
  fetchInventoryMeta,
  fetchInventoryStocks,
} from "./lib/inventoryData";
import type { InventoryMovementType } from "./db";
import type {
  StockAuditItemRow,
  StockAuditRow,
  StockTransferItemRow,
  StockTransferRow,
} from "./lib/inventoryUtils";
import { AuditDrawer } from "./partials/AuditDrawer";
import { BulkReceiveDrawer } from "./partials/BulkReceiveDrawer";
import { StockAdjustDrawer } from "./partials/StockAdjustDrawer";
import { TransferDrawer } from "./partials/TransferDrawer";
import { inventoryPermission } from "./permission";

export type StockAdjustDrawerActionProps = {
  defaultBranchId?: number;
  initialVariantId?: number | null;
  initialMode?: "add" | "subtract" | "set";
  initialMovementType?: InventoryMovementType;
};

export type TransferDrawerActionProps = {
  defaultFromBranchId?: number;
  transfer?: StockTransferRow | null;
  transferItems?: StockTransferItemRow[];
};

export type BulkReceiveDrawerActionProps = {
  defaultBranchId?: number;
};

export type AuditDrawerActionProps = {
  defaultBranchId?: number;
  audit?: StockAuditRow | null;
  auditItems?: StockAuditItemRow[];
};

function GlobalStockAdjustDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<StockAdjustDrawerActionProps, void>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const metaState = useSync(() => fetchInventoryMeta(orgId), [orgId]);
  const stocksState = useSync(() => fetchInventoryStocks(orgId), [orgId]);
  const meta = metaState.data ?? EMPTY_INVENTORY_META;

  if (!workspace || !user) return null;

  return (
    <StockAdjustDrawer
      open={open}
      orgId={orgId}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      defaultBranchId={props.defaultBranchId || workspace.branch.id}
      branches={meta.branches}
      variants={meta.variants}
      stocks={stocksState.data ?? []}
      initialVariantId={props.initialVariantId ?? null}
      initialMode={props.initialMode ?? "add"}
      initialMovementType={props.initialMovementType}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={() => {
        success();
      }}
    />
  );
}

function GlobalTransferDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<TransferDrawerActionProps, void>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const metaState = useSync(() => fetchInventoryMeta(orgId), [orgId]);
  const stocksState = useSync(() => fetchInventoryStocks(orgId), [orgId]);
  const meta = metaState.data ?? EMPTY_INVENTORY_META;

  if (!workspace || !user) return null;

  return (
    <TransferDrawer
      open={open}
      orgId={orgId}
      userId={user.id}
      defaultFromBranchId={props.defaultFromBranchId || workspace.branch.id}
      branches={meta.branches}
      variants={meta.variants}
      stocks={stocksState.data ?? []}
      transfer={props.transfer ?? null}
      transferItems={props.transferItems ?? []}
      canTransfer={inventoryPermission.has("transfer")}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={() => {
        success();
      }}
    />
  );
}

function GlobalBulkReceiveDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<BulkReceiveDrawerActionProps, void>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const metaState = useSync(() => fetchInventoryMeta(orgId), [orgId]);
  const stocksState = useSync(() => fetchInventoryStocks(orgId), [orgId]);
  const meta = metaState.data ?? EMPTY_INVENTORY_META;

  if (!workspace || !user) return null;

  return (
    <BulkReceiveDrawer
      open={open}
      orgId={orgId}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      defaultBranchId={props.defaultBranchId || workspace.branch.id}
      branches={meta.branches}
      variants={meta.variants}
      stocks={stocksState.data ?? []}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={() => {
        success();
      }}
    />
  );
}

function GlobalAuditDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<AuditDrawerActionProps, void>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const metaState = useSync(() => fetchInventoryMeta(orgId), [orgId]);
  const stocksState = useSync(() => fetchInventoryStocks(orgId), [orgId]);
  const meta = metaState.data ?? EMPTY_INVENTORY_META;

  if (!workspace || !user) return null;

  return (
    <AuditDrawer
      open={open}
      orgId={orgId}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      defaultBranchId={props.defaultBranchId || workspace.branch.id}
      branches={meta.branches}
      categories={meta.categories}
      variants={meta.variants}
      stocks={stocksState.data ?? []}
      audit={props.audit ?? null}
      auditItems={props.auditItems ?? []}
      canAdjust={inventoryPermission.has("adjust")}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={() => {
        success();
      }}
    />
  );
}

export const inventoryDrawers: Record<string, AppDrawerConfig<any, any>> = {
  adjust: {
    title: "Adjust Stock",
    description:
      "Record stock in, deductions, audit counts, or multi-variant restocks per branch.",
    size: "lg",
    permission: "adjust",
    component: GlobalStockAdjustDrawer,
  },
  transfer: {
    title: "Stock Transfer",
    description:
      "Move inventory from one branch to another with full audit history.",
    size: "lg",
    permission: "transfer",
    component: GlobalTransferDrawer,
  },
  receive: {
    title: "Bulk Stock Receive",
    description:
      "Receive a multi-product supplier invoice or restock all low-stock items in one batch.",
    size: "lg",
    permission: "adjust",
    component: GlobalBulkReceiveDrawer,
  },
  audit: {
    title: "Stock Audit",
    description:
      "Start a physical stock count session or reconcile variances automatically.",
    size: "lg",
    permission: "audit",
    component: GlobalAuditDrawer,
  },
};
