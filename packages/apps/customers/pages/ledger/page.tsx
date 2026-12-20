import { useMemo, useState } from "react";
import { BookOpenCheck, Search, Wallet } from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer } from "xanos";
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
  type ColumnDef,
} from "xanos/ui";
import {
  EMPTY_CUSTOMER_META,
  EMPTY_PAGINATED_LEDGER,
  fetchAllOrgCustomersSummary,
  fetchCustomersMeta,
  fetchPaginatedCustomerLedger,
} from "../../lib/customerData";
import {
  CUSTOMER_LEDGER_META,
  formatDateTime,
  formatMoney,
  PAYMENT_METHOD_LABELS,
  type CustomerLedgerRow,
} from "../../lib/customerUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { CustomerBalanceDrawer } from "../../partials/CustomerBalanceDrawer";
import { customersPermission } from "../../permission";

export default function CustomerLedgerPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canAdjustBalance = customersPermission.has("adjust_balance");

  const [typeFilter, setTypeFilter] = useState("all");
  const [customerFilter, setCustomerFilter] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [balanceOpen, setBalanceOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(
    null,
  );

  const { data: metaRaw } = useSync(() => fetchCustomersMeta(orgId), [orgId]);
  const { data: customersRaw, reload: reloadCustomers } = useSync(
    () => fetchAllOrgCustomersSummary(orgId),
    [orgId],
  );
  const {
    data: pagedRaw,
    isLoading,
    reload: reloadLedger,
  } = useSync(
    () =>
      fetchPaginatedCustomerLedger({
        orgId,
        page,
        pageSize,
        typeFilter,
        customerFilter,
        searchQuery: debouncedQuery,
      }),
    [orgId, page, pageSize, typeFilter, customerFilter, debouncedQuery],
  );

  const meta = metaRaw ?? EMPTY_CUSTOMER_META;
  const customers = customersRaw ?? [];
  const paged = pagedRaw ?? EMPTY_PAGINATED_LEDGER;
  const currency = workspace?.org.currency ?? "USD";

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers],
  );
  const branchMap = useMemo(
    () => new Map(meta.branches.map((b) => [b.id, b])),
    [meta.branches],
  );
  const userMap = useMemo(
    () => new Map(meta.users.map((u) => [u.id, u])),
    [meta.users],
  );

  const activeCustomer =
    (selectedCustomerId ? customerMap.get(selectedCustomerId) : undefined) ??
    (customerFilter !== "all"
      ? customerMap.get(Number(customerFilter))
      : undefined) ??
    customers[0] ??
    null;

  const columns = useMemo<ColumnDef<CustomerLedgerRow>[]>(
    () => [
      {
        accessorKey: "createdAt",
        meta: {
          label: "Date",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Date",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "customer",
        meta: {
          label: "Customer",
          skeleton: () => <Skeleton className="h-4 w-36" />,
        },
        header: "Customer",
        cell: ({ row }) => {
          const c = customerMap.get(row.original.customerId);
          return (
            <div className="flex flex-col">
              <span className="font-medium">
                {c?.name ?? `Customer #${row.original.customerId}`}
              </span>
              {c?.phone && (
                <span className="font-mono text-xs text-muted-foreground">
                  {c.phone}
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "type",
        meta: {
          label: "Type",
          skeleton: () => <Skeleton className="h-5 w-24 rounded-full" />,
        },
        header: "Type",
        cell: ({ row }) => {
          const cfg = CUSTOMER_LEDGER_META[row.original.type];
          return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
        },
      },
      {
        accessorKey: "amount",
        meta: {
          label: "Amount",
          skeleton: () => <Skeleton className="h-4 w-20" />,
        },
        header: "Amount",
        cell: ({ row }) => {
          const entry = row.original;
          const cfg = CUSTOMER_LEDGER_META[entry.type];
          return (
            <span className="font-mono text-xs font-medium">
              {cfg.isPoints
                ? `${entry.amount} pts`
                : formatMoney(entry.amount, currency)}
            </span>
          );
        },
      },
      {
        id: "balanceAfter",
        meta: {
          label: "Balance After",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Balance After",
        cell: ({ row }) => {
          const entry = row.original;
          const cfg = CUSTOMER_LEDGER_META[entry.type];
          if (cfg.isPoints) {
            return (
              <span className="font-mono text-xs text-muted-foreground">
                {entry.pointsAfter} pts
              </span>
            );
          }
          return (
            <span className="font-mono text-xs text-muted-foreground">
              {entry.dueAfter < 0
                ? `Credit ${formatMoney(Math.abs(entry.dueAfter), currency)}`
                : `Due ${formatMoney(entry.dueAfter, currency)}`}
            </span>
          );
        },
      },
      {
        id: "method",
        meta: {
          label: "Method & Note",
          skeleton: () => <Skeleton className="h-4 w-32" />,
        },
        header: "Method & Reference",
        cell: ({ row }) => {
          const entry = row.original;
          const staff = entry.createdById
            ? userMap.get(entry.createdById)?.name
            : null;
          const branch = entry.branchId
            ? branchMap.get(entry.branchId)?.name
            : null;
          return (
            <div className="flex max-w-[260px] flex-col text-xs">
              <span className="truncate font-medium">
                {PAYMENT_METHOD_LABELS[entry.paymentMethod]}
                {entry.referenceCode ? ` · ${entry.referenceCode}` : ""}
              </span>
              <span className="truncate text-muted-foreground">
                {entry.note || [branch, staff].filter(Boolean).join(" · ") || "—"}
              </span>
            </div>
          );
        },
      },
    ],
    [customerMap, branchMap, userMap, currency],
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Customer Ledger"
        description="Track due charges, payments received, store credits, and loyalty point activity."
        actions={
          canAdjustBalance && customers.length > 0 ? (
            <Button
              type="button"
              size="sm"
              responsiveIcon
              aria-label="Record Entry"
              title="Record Entry"
              onClick={() => {
                if (!activeCustomer) return;
                Drawer.open(
                  "customers:balance",
                  { customer: activeCustomer, branchId },
                  {
                    title: activeCustomer.name,
                    description: `${activeCustomer.phone || activeCustomer.email || activeCustomer.code || "Customer"} · Due, store credit & loyalty ledger`,
                    onSuccess: () => {
                      void reloadCustomers();
                      void reloadLedger();
                    },
                  },
                );
              }}
            >
              <Wallet data-icon="inline-start" />
              <span className="hidden sm:inline">Record Entry</span>
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={paged.entries}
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
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  setTypeFilter(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-44 bg-card">
                  <SelectValue>
                    {typeFilter === "all"
                      ? "All Transactions"
                      : (CUSTOMER_LEDGER_META[
                          typeFilter as keyof typeof CUSTOMER_LEDGER_META
                        ]?.label ?? "All Transactions")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Transactions</SelectItem>
                  <SelectItem value="payment_received">
                    Payment Received
                  </SelectItem>
                  <SelectItem value="sale_due">Due Added</SelectItem>
                  <SelectItem value="store_credit">Store Credit</SelectItem>
                  <SelectItem value="points_earned">Points Earned</SelectItem>
                  <SelectItem value="points_redeemed">
                    Points Redeemed
                  </SelectItem>
                </SelectContent>
              </Select>

              {customers.length > 0 && (
                <Select
                  value={customerFilter}
                  onValueChange={(v) => {
                    setCustomerFilter(v ?? "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-48 bg-card">
                    <SelectValue>
                      {customerFilter === "all"
                        ? "All Customers"
                        : (customerMap.get(Number(customerFilter))?.name ??
                          "Customer")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Customers</SelectItem>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search customer, receipt #, note..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                className="h-8 bg-card pl-8 text-sm"
              />
            </div>
          </div>
        }
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpenCheck />
              </EmptyMedia>
              <EmptyTitle>No ledger entries yet</EmptyTitle>
              <EmptyDescription>
                Due collections, store credit adjustments, and loyalty point
                activity will appear here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      />
    </div>
  );
}
