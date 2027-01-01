import { useMemo } from "react";
import { FileText, Plus } from "lucide-react";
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
import type { InvoiceDocType, InvoiceStatus } from "../../db";
import {
  fetchInvoices,
  formatMoney,
  formatShortDate,
  INVOICE_STATUS_META,
  type InvoiceRow,
} from "../../lib/invoiceData";
import { invoicesPermission } from "../../permission";

export default function InvoicesListPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canCreate = invoicesPermission.has("create");

  const table = useDataTable(
    {
      type: "all",
      status: "all",
      q: "",
      page: 1,
      pageSize: 15,
    },
    { tabKey: "type" },
  );

  const docType = (table.filters.type || "all") as "all" | InvoiceDocType;
  const statusFilter = (table.filters.status || "all") as "all" | InvoiceStatus;
  const search = table.search;
  const page = table.page;
  const pageSize = table.pageSize;

  const state = useSync(
    () =>
      fetchInvoices({
        orgId,
        branchId: isOwner ? null : (workspace?.branch.id ?? null),
        docType,
        status: statusFilter,
      }),
    [orgId, isOwner, workspace?.branch.id, docType, statusFilter],
  );

  const rows = useMemo(() => {
    const all = state.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (r) =>
        r.invoiceNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q),
    );
  }, [state.data, search]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, page, pageSize]);

  const columns = useMemo<ColumnDef<InvoiceRow>[]>(
    () => [
      {
        accessorKey: "invoiceNumber",
        header: "Number",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">
            {row.original.invoiceNumber}
          </span>
        ),
      },
      {
        accessorKey: "customerName",
        header: "Client",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.customerName}</span>
        ),
      },
      {
        accessorKey: "docType",
        header: "Type",
        cell: ({ row }) => (
          <Badge variant="outline" className="text-[10px] capitalize">
            {row.original.docType}
          </Badge>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge
            variant={INVOICE_STATUS_META[row.original.status].variant}
            className="text-[10px]"
          >
            {INVOICE_STATUS_META[row.original.status].label}
          </Badge>
        ),
      },
      {
        accessorKey: "issueDate",
        header: "Issued",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            {formatShortDate(row.original.issueDate)}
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
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="All Documents"
        description="Filter, search & manage client invoices and quotations"
        actions={
          canCreate && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  Drawer.open(
                    "invoices:create",
                    { docType: "quotation", branchId: workspace.branch.id },
                    {
                      title: "New Quotation",
                      onSuccess: () => void state.reload(),
                    },
                  )
                }
              >
                <Plus className="mr-1.5 size-4" />
                Quotation
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  Drawer.open(
                    "invoices:create",
                    { docType: "invoice", branchId: workspace.branch.id },
                    {
                      title: "New Invoice",
                      onSuccess: () => void state.reload(),
                    },
                  )
                }
              >
                <Plus className="mr-1.5 size-4" />
                Invoice
              </Button>
            </div>
          )
        }
      />

      <DataTable
        table={table}
        columns={columns}
        data={pagedRows}
        totalItems={rows.length}
        getRowId={(inv) => String(inv.id)}
        isLoading={state.isLoading && !state.data}
        onRowClick={(inv) =>
          Drawer.open(
            "invoices:view",
            { invoice: inv },
            {
              title: inv.invoiceNumber,
              onSuccess: () => void state.reload(),
            },
          )
        }
        tabs={{
          items: [
            { value: "all", label: "All" },
            { value: "invoice", label: "Invoices" },
            { value: "quotation", label: "Quotations" },
          ],
        }}
        filters={[
          {
            key: "status",
            placeholder: "All Statuses",
            options: [
              { value: "all", label: "All Statuses" },
              { value: "draft", label: "Draft" },
              { value: "sent", label: "Sent" },
              { value: "paid", label: "Paid" },
              { value: "overdue", label: "Overdue" },
              { value: "cancelled", label: "Cancelled" },
            ],
          },
        ]}
        search={{
          placeholder: "Search invoice # or client...",
        }}
        empty={{
          icon: FileText,
          title: "No documents found",
          description:
            "Try adjusting your filters or create a new invoice or quotation.",
        }}
      />
    </div>
  );
}
