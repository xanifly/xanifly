import { useMemo, useState } from "react";
import { Printer, Receipt, RotateCcw, Search } from "lucide-react";
import { useSync } from "xansync";
import { Auth } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
  type ColumnDef,
} from "xanos/ui";
import {
  EMPTY_PAGINATED_POS_SALES,
  fetchPaginatedPosSales,
  fetchPosSaleItems,
  refundPosSale,
} from "../../lib/posData";
import {
  formatDateTime,
  formatMoney,
  POS_PAYMENT_LABELS,
  POS_SALE_STATUS_META,
  type PosSaleItemRow,
  type PosSaleRow,
} from "../../lib/posUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { ReceiptDialog } from "../../partials/ReceiptDialog";
import { posPermission } from "../../permission";

export default function PosSalesPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canRefund = posPermission.has("refund");

  const [statusTab, setStatusTab] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [activeSale, setActiveSale] = useState<PosSaleRow | null>(null);
  const [activeItems, setActiveItems] = useState<PosSaleItemRow[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);

  const {
    data: pagedRaw,
    isLoading,
    reload,
  } = useSync(
    () =>
      fetchPaginatedPosSales({
        orgId,
        branchId,
        page,
        pageSize,
        statusTab,
        methodFilter,
        searchQuery: debouncedQuery,
      }),
    [orgId, branchId, page, pageSize, statusTab, methodFilter, debouncedQuery],
  );

  const paged = pagedRaw ?? EMPTY_PAGINATED_POS_SALES;
  const currency = workspace?.org.currency ?? "USD";

  const openReceipt = async (sale: PosSaleRow) => {
    setActiveSale(sale);
    const items = await fetchPosSaleItems(orgId, sale.id);
    setActiveItems(items);
    setReceiptOpen(true);
  };

  const handleRefund = async (sale: PosSaleRow) => {
    if (!canRefund) return;
    setBusyId(sale.id);
    try {
      await refundPosSale({ orgId, sale, userId: user.id });
      toast.add({
        title: `Refunded ${sale.receiptNumber} and restored stock.`,
        type: "success",
      });
      void reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to refund receipt.",
        type: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const columns = useMemo<ColumnDef<PosSaleRow>[]>(
    () => [
      {
        accessorKey: "receiptNumber",
        meta: {
          label: "Receipt #",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Receipt #",
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-mono text-sm font-medium">
              {row.original.receiptNumber}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDateTime(row.original.createdAt)}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "customerName",
        meta: {
          label: "Customer",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Customer",
        cell: ({ row }) => (
          <div className="flex flex-col text-xs">
            <span className="font-medium">{row.original.customerName}</span>
            {row.original.customerPhone && (
              <span className="font-mono text-muted-foreground">
                {row.original.customerPhone}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "itemsCount",
        meta: {
          label: "Items",
          skeleton: () => <Skeleton className="h-4 w-12" />,
        },
        header: "Items",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.itemsCount} item
            {row.original.itemsCount === 1 ? "" : "s"}
          </span>
        ),
      },
      {
        accessorKey: "paymentMethod",
        meta: {
          label: "Payment",
          skeleton: () => <Skeleton className="h-5 w-20 rounded-full" />,
        },
        header: "Payment",
        cell: ({ row }) => (
          <Badge variant="outline" className="font-normal">
            {POS_PAYMENT_LABELS[row.original.paymentMethod]}
          </Badge>
        ),
      },
      {
        accessorKey: "grandTotal",
        meta: {
          label: "Total",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: "Total",
        cell: ({ row }) => (
          <div className="flex flex-col font-mono text-xs">
            <span className="font-semibold">
              {formatMoney(row.original.grandTotal, currency)}
            </span>
            {row.original.dueAmount > 0 && (
              <span className="text-[11px] text-destructive">
                Due {formatMoney(row.original.dueAmount, currency)}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: "status",
        meta: {
          label: "Status",
          skeleton: () => <Skeleton className="h-5 w-20 rounded-full" />,
        },
        header: "Status",
        cell: ({ row }) => {
          const cfg = POS_SALE_STATUS_META[row.original.status];
          return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
        },
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        meta: {
          headerClassName: "w-32 text-right",
          cellClassName: "text-right",
        },
        header: () => null,
        cell: ({ row }) => (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              title="View / Print Receipt"
              onClick={() => void openReceipt(row.original)}
            >
              <Printer className="size-3.5" />
            </Button>
            {canRefund && row.original.status === "completed" && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busyId === row.original.id}
                className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                onClick={() => void handleRefund(row.original)}
              >
                <RotateCcw className="size-3" />
                Refund
              </Button>
            )}
          </div>
        ),
      },
    ],
    [currency, canRefund, busyId],
  );

  if (!workspace) return null;
  const { org, branch } = workspace;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Sales History"
        description={`Counter receipts, reprints, and refunds for ${branch.name}.`}
      />

      <DataTable
        columns={columns}
        data={paged.sales}
        getRowId={(r) => String(r.id)}
        isLoading={isLoading}
        pagination={{
          page,
          pageSize,
          totalItems: paged.total,
          onPageChange: setPage,
          onPageSizeChange: (next) => {
            setPageSize(next);
            setPage(1);
          },
        }}
        toolbar={
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              value={statusTab}
              onValueChange={(v) => {
                setStatusTab(v);
                setPage(1);
              }}
            >
              <TabsList variant="line">
                <TabsTrigger value="all" className="px-3">
                  All
                </TabsTrigger>
                <TabsTrigger value="completed" className="px-3">
                  Completed
                </TabsTrigger>
                <TabsTrigger value="refunded" className="px-3">
                  Refunded
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={methodFilter}
                onValueChange={(v) => {
                  setMethodFilter(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-40 bg-card">
                  <SelectValue>
                    {methodFilter === "all"
                      ? "All Methods"
                      : (POS_PAYMENT_LABELS[
                          methodFilter as keyof typeof POS_PAYMENT_LABELS
                        ] ?? "All Methods")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Methods</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="mobile_banking">Mobile Banking</SelectItem>
                  <SelectItem value="split">Split Payment</SelectItem>
                  <SelectItem value="due">Due / Credit</SelectItem>
                </SelectContent>
              </Select>

              <div className="relative w-full sm:w-60">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search receipt #, customer..."
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>
            </div>
          </div>
        }
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Receipt />
              </EmptyMedia>
              <EmptyTitle>No POS receipts yet</EmptyTitle>
              <EmptyDescription>
                Completed counter sales will appear here for reprinting and
                refunds.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      />

      <ReceiptDialog
        open={receiptOpen}
        orgName={org.name}
        branchName={branch.name}
        branchPhone={branch.phone}
        branchAddress={branch.address}
        currency={currency}
        cashierName={user.name}
        sale={activeSale}
        items={activeItems}
        onOpenChange={setReceiptOpen}
      />
    </div>
  );
}
