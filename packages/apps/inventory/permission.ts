import { Permission } from "xanos/permissions";

export const inventoryPermission = new Permission({
  app: "inventory",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View inventory",
      description: "Check stock counts, warehouse levels, and movement logs.",
    },
    {
      key: "adjust",
      label: "Adjust stock",
      description: "Update stock quantities and log manual stock adjustments.",
    },
    {
      key: "transfer",
      label: "Transfer stock",
      description:
        "Create, dispatch, and receive stock transfers between branches.",
    },
    {
      key: "audit",
      label: "Run stock audits",
      description:
        "Start physical stock count sessions and reconcile variances.",
    },
    {
      key: "print_labels",
      label: "Print barcode labels",
      description: "Generate and print scannable barcode sticker sheets.",
    },
    {
      key: "view_reports",
      label: "View inventory reports",
      description:
        "Access movement summaries, stock valuation, damage, low-stock, and dead-stock reports.",
    },
    {
      key: "manage_settings",
      label: "Manage inventory settings",
      description:
        "Configure default reorder point, negative stock rule, and barcode label defaults.",
    },
  ] as const,
});
