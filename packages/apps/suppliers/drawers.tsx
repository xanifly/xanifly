import { Auth, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import type { SupplierRow } from "./lib/supplierUtils";
import { SupplierDrawer } from "./partials/SupplierDrawer";
import { SupplierPayableDrawer } from "./partials/SupplierPayableDrawer";
import { SupplierPreviewDrawer } from "./partials/SupplierPreviewDrawer";
import { suppliersPermission } from "./permission";

export type SupplierDrawerActionProps = {
  supplier?: SupplierRow | null;
  readOnly?: boolean;
};

export type SupplierPayableDrawerActionProps = {
  supplier: SupplierRow;
  branchId?: number;
};

function GlobalSupplierDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<SupplierDrawerActionProps, SupplierRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  if (!workspace || !user) return null;

  return (
    <SupplierDrawer
      open={open}
      orgId={workspace.org.id}
      userId={user.id}
      supplier={props.supplier ?? null}
      readOnly={Boolean(props.readOnly)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={(saved) => {
        success(saved);
      }}
    />
  );
}

function GlobalSupplierPayableDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<SupplierPayableDrawerActionProps, void>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  if (!workspace || !user) return null;

  const canAdjust = suppliersPermission.has("adjust_balance");

  return (
    <SupplierPayableDrawer
      open={open}
      orgId={workspace.org.id}
      orgName={workspace.org.name}
      branchId={props.branchId || workspace.branch.id}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      supplier={props.supplier ?? null}
      canAdjust={canAdjust}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={() => {
        success();
      }}
    />
  );
}

export const supplierDrawers: Record<string, AppDrawerConfig<any, any>> = {
  preview: {
    title: "Supplier Preview",
    description: "Quick overview of vendor contact, balance, and terms.",
    size: "md",
    component: ({ props, close }: AppDrawerComponentProps<{ supplierId?: number; supplier?: SupplierRow | null }>) => (
      <SupplierPreviewDrawer
        supplierId={Number(props?.supplierId ?? props?.supplier?.id ?? 0)}
        initialSupplier={props?.supplier ?? null}
        onClose={close}
      />
    ),
  },
  create: {
    title: "Add Supplier",
    description:
      "Save vendor details to manage purchases, lead times, and payable dues.",
    size: "lg",
    permission: "create",
    component: GlobalSupplierDrawer,
  },
  view: {
    title: "Supplier Details",
    description: "View vendor contacts, payment terms, and payout details.",
    size: "lg",
    component: (ctx) => (
      <GlobalSupplierDrawer
        {...ctx}
        props={{ ...ctx.props, readOnly: ctx.props?.readOnly ?? true }}
      />
    ),
  },
  edit: {
    title: "Edit Supplier",
    description: "Update vendor contacts, payment terms, and payout details.",
    size: "lg",
    permission: "edit",
    component: GlobalSupplierDrawer,
  },
  payable: {
    title: "Supplier Payable",
    description: "Purchase bills & payable settlement.",
    size: "lg",
    component: GlobalSupplierPayableDrawer,
  },
};
