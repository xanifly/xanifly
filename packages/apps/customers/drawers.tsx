import { Auth, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import type { CustomerRow } from "./lib/customerUtils";
import { CustomerBalanceDrawer } from "./partials/CustomerBalanceDrawer";
import { CustomerDrawer } from "./partials/CustomerDrawer";
import { CustomerOverviewDrawer } from "./partials/CustomerOverviewDrawer";
import { customersPermission } from "./permission";

export type CustomerDrawerActionProps = {
  customer?: CustomerRow | null;
  readOnly?: boolean;
  defaultBranchId?: number;
  initialName?: string;
  initialPhone?: string;
};

export type CustomerBalanceDrawerActionProps = {
  customer: CustomerRow;
  branchId?: number;
};

export type CustomerOverviewDrawerActionProps = {
  customerId: number;
};

function GlobalCustomerDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<CustomerDrawerActionProps, CustomerRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  if (!workspace || !user) return null;

  const branchOptions = workspace.branches.map((b) => ({
    id: b.id,
    name: b.name,
    isMain: Boolean(b.isMain),
  }));

  return (
    <CustomerDrawer
      open={open}
      orgId={workspace.org.id}
      userId={user.id}
      defaultBranchId={props.defaultBranchId || workspace.branch.id}
      currency={workspace.org.currency ?? "BDT"}
      branches={branchOptions}
      customer={props.customer ?? null}
      initialName={props.initialName}
      initialPhone={props.initialPhone}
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

function GlobalCustomerBalanceDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<CustomerBalanceDrawerActionProps, void>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  if (!workspace || !user) return null;

  const canAdjust = customersPermission.has("adjust_balance");

  return (
    <CustomerBalanceDrawer
      open={open}
      orgId={workspace.org.id}
      orgName={workspace.org.name}
      branchId={props.branchId || workspace.branch.id}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      customer={props.customer ?? null}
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

function GlobalCustomerOverviewDrawer({
  open,
  props,
  close,
}: AppDrawerComponentProps<CustomerOverviewDrawerActionProps, void>) {
  const workspace = useUserBranchWorkspace();
  if (!workspace || !props?.customerId) return null;

  return (
    <CustomerOverviewDrawer
      open={open}
      orgId={workspace.org.id}
      customerId={Number(props.customerId)}
      currency={workspace.org.currency ?? "BDT"}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
    />
  );
}

export const customerDrawers: Record<string, AppDrawerConfig<any, any>> = {
  create: {
    title: "Add Customer",
    description:
      "Save customer contact details for faster POS, orders, and due tracking.",
    size: "lg",
    permission: "create",
    component: GlobalCustomerDrawer,
  },
  view: {
    title: "Customer Details",
    description: "View customer profile, contact information, and credit settings.",
    size: "lg",
    component: (ctx) => (
      <GlobalCustomerDrawer
        {...ctx}
        props={{ ...ctx.props, readOnly: ctx.props?.readOnly ?? true }}
      />
    ),
  },
  edit: {
    title: "Edit Customer",
    description:
      "Update customer profile, contact information, and credit settings.",
    size: "lg",
    permission: "edit",
    component: GlobalCustomerDrawer,
  },
  balance: {
    title: "Customer Balance",
    description: "Due, store credit & loyalty ledger.",
    size: "lg",
    component: GlobalCustomerBalanceDrawer,
  },
  overview: {
    title: "Customer 360° Overview",
    description: "Purchase history, delivery success rate & cancellation behavior.",
    size: "lg",
    component: GlobalCustomerOverviewDrawer,
  },
};
