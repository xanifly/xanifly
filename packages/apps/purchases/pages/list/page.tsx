import { useMemo } from "react";
import { ClipboardList, Plus } from "lucide-react";
import { useSync } from "xansync";
import { Drawer } from "xanos";
import { useDataTable, useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  SectionPageHeader,
  type ColumnDef,
} from "xanos/ui";
import type { PurchaseStatus } from "../../db";
import { fetchPurchases } from "../../lib/purchaseData";
import {
  formatMoney,
  formatShortDate,
  PURCHASE_PAYMENT_META,
  PURCHASE_STATUS_META,
  type PurchaseRow,
} from "../../lib/purchaseUtils";
import { purchasesPermission } from "../../permission";

export default function PurchasesListPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canCreate = purchasesPermission.has("create");

  const table = useDataTable(
    {
      status: "all",
      q: "",
      page: 1,
      pageSize: 15,
    },
    { tabKey: "status" },
  );

  const tab = (table.filters.status || "all") as "all" | PurchaseStatus;
  const search = table.search;
  const page = table.page;
  const pageSize = table.pageSize;

  const state = useSync(
    () =>
      fetchPurchases({
        orgId,
        branchId: isOwner ? null : (workspace?.branch.id ?? null),
        status: tab,
      }),
    [orgId, isOwner, workspace?.branch.id, tab],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (state.data ?? []).filter((po) =>
      q
        ? po.poNumber.toLowerCase().includes(q) ||
          po.supplierName.toLowerCase().includes(q)
        : true,
    );
  }, [state.data, search]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, page, pageSize]);

  const columns = useMemo<ColumnDef<PurchaseRow>[]>(
    () => [
      {
        accessorKey: "poNumber",
        header: "PO #",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">
            {row.original.poNumber}
          </span>
        ),
      },
      {
        accessorKey: "supplierName",
        header: "Supplier",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.supplierName}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={PURCHASE_STATUS_META[row.original.status].variant}
            className="text-[10px]"
          >
            {PURCHASE_STATUS_META[row.original.status].label}
          </Badge>
        ),
      },
      {
        accessorKey: "paymentStatus",
        header: "Payment",
        cell: ({ row }) => (
          <Badge
            variant={PURCHASE_PAYMENT_META[row.original.paymentStatus].variant}
            className="text-[10px]"
          >
            {PURCHASE_PAYMENT_META[row.original.paymentStatus].label}
          </Badge>
        ),
      },
      {
        accessorKey: "createdAt",
        header: "Date",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatShortDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        accessorKey: "totalAmount",
        header: () => <div className="text-right">Total</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-semibold whitespace-nowrap">
            {formatMoney(row.original.totalAmount, currency)}
          </div>
        ),
      },
      {
        accessorKey: "dueAmount",
        header: () => <div className="text-right">Due</div>,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs text-rose-500 whitespace-nowrap">
            {formatMoney(row.original.dueAmount, currency)}
          </div>
        ),
      },
    ],
    [currency],
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Purchase Orders"
        description="Manage supplier POs, stock receiving, and payments"
        actions={
          canCreate && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "purchases:create",
                  { branchId: workspace.branch.id },
                  { onSuccess: () => void state.reload() },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              New PO
            </Button>
          )
        }
      />

      <DataTable
        table={table}
        columns={columns}
        data={pagedRows}
        totalItems={rows.length}
        getRowId={(po) => String(po.id)}
        isLoading={state.isLoading && !state.data}
        onRowClick={(po) =>
          Drawer.open(
            "purchases:view",
            { purchase: po },
            {
              title: po.poNumber,
              onSuccess: () => void state.reload(),
            },
          )
        }
        tabs={{
          items: [
            { value: "all", label: "All" },
            { value: "draft", label: "Draft" },
            { value: "ordered", label: "Ordered" },
            { value: "received", label: "Received" },
            { value: "cancelled", label: "Cancelled" },
          ],
        }}
        search={{
          placeholder: "Search PO # or supplier...",
        }}
        empty={{
          icon: ClipboardList,
          title: "No purchase orders",
          description:
            "Create a new purchase order to restock branch inventory.",
        }}
      />
    </div>
  );
}
