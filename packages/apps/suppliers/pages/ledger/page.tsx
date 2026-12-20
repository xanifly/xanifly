import { useMemo, useState } from "react";
import { ReceiptText, Search, Wallet } from "lucide-react";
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
  EMPTY_PAGINATED_SUPPLIER_LEDGER,
  EMPTY_SUPPLIER_META,
  fetchAllOrgSuppliersSummary,
  fetchPaginatedSupplierLedger,
  fetchSuppliersMeta,
} from "../../lib/supplierData";
import {
  formatDateTime,
  formatMoney,
  SUPPLIER_LEDGER_META,
  SUPPLIER_PAYMENT_METHOD_LABELS,
  type SupplierLedgerRow,
} from "../../lib/supplierUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { SupplierPayableDrawer } from "../../partials/SupplierPayableDrawer";
import { suppliersPermission } from "../../permission";

export default function SupplierLedgerPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;

  const canAdjustBalance = suppliersPermission.has("adjust_balance");

  const [typeFilter, setTypeFilter] = useState("all");
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [payableOpen, setPayableOpen] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(
    null,
  );

  const { data: metaRaw } = useSync(() => fetchSuppliersMeta(orgId), [orgId]);
  const { data: suppliersRaw, reload: reloadSuppliers } = useSync(
    () => fetchAllOrgSuppliersSummary(orgId),
    [orgId],
  );
  const {
    data: pagedRaw,
    isLoading,
    reload: reloadLedger,
  } = useSync(
    () =>
      fetchPaginatedSupplierLedger({
        orgId,
        page,
        pageSize,
        typeFilter,
        supplierFilter,
        searchQuery: debouncedQuery,
      }),
    [orgId, page, pageSize, typeFilter, supplierFilter, debouncedQuery],
  );

  const meta = metaRaw ?? EMPTY_SUPPLIER_META;
  const suppliers = suppliersRaw ?? [];
  const paged = pagedRaw ?? EMPTY_PAGINATED_SUPPLIER_LEDGER;
  const currency = workspace?.org.currency ?? "USD";

  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers],
  );
  const branchMap = useMemo(
    () => new Map(meta.branches.map((b) => [b.id, b])),
    [meta.branches],
  );
  const userMap = useMemo(
    () => new Map(meta.users.map((u) => [u.id, u])),
    [meta.users],
  );

  const activeSupplier =
    (selectedSupplierId ? supplierMap.get(selectedSupplierId) : undefined) ??
    (supplierFilter !== "all"
      ? supplierMap.get(Number(supplierFilter))
      : undefined) ??
    suppliers[0] ??
    null;

  const columns = useMemo<ColumnDef<SupplierLedgerRow>[]>(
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
        id: "supplier",
        meta: {
          label: "Supplier",
          skeleton: () => <Skeleton className="h-4 w-36" />,
        },
        header: "Supplier",
        cell: ({ row }) => {
          const s = supplierMap.get(row.original.supplierId);
          return (
            <div className="flex flex-col">
              <span className="font-medium">
                {s?.name ?? `Supplier #${row.original.supplierId}`}
              </span>
              {s?.phone && (
                <span className="font-mono text-xs text-muted-foreground">
                  {s.phone}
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
          const cfg = SUPPLIER_LEDGER_META[row.original.type];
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
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium">
            {formatMoney(row.original.amount, currency)}
          </span>
        ),
      },
      {
        id: "balanceAfter",
        meta: {
          label: "Payable After",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Payable After",
        cell: ({ row }) => {
          const bal = row.original.payableAfter;
          return (
            <span className="font-mono text-xs text-muted-foreground">
              {bal < 0
                ? `Adv ${formatMoney(Math.abs(bal), currency)}`
                : formatMoney(bal, currency)}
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
                {SUPPLIER_PAYMENT_METHOD_LABELS[entry.paymentMethod]}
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
    [supplierMap, branchMap, userMap, currency],
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Supplier Ledger"
        description="Track vendor purchase bills, payouts, credit notes, and payable settlements."
        actions={
          canAdjustBalance && suppliers.length > 0 ? (
            <Button
              type="button"
              size="sm"
              responsiveIcon
              aria-label="Record Entry"
              title="Record Entry"
              onClick={() => {
                if (!activeSupplier) return;
                Drawer.open(
                  "suppliers:payable",
                  { supplier: activeSupplier, branchId },
                  {
                    title: activeSupplier.name,
                    description: `${activeSupplier.contactPerson || activeSupplier.phone || activeSupplier.code || "Vendor"} · Purchase bills & payable settlement`,
                    onSuccess: () => {
                      void reloadSuppliers();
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
                      : (SUPPLIER_LEDGER_META[
                          typeFilter as keyof typeof SUPPLIER_LEDGER_META
                        ]?.label ?? "All Transactions")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Transactions</SelectItem>
                  <SelectItem value="purchase_bill">Purchase Bill</SelectItem>
                  <SelectItem value="payment_made">Payment Made</SelectItem>
                  <SelectItem value="credit_note">Credit Note</SelectItem>
                  <SelectItem value="adjustment">Adjustment</SelectItem>
                </SelectContent>
              </Select>

              {suppliers.length > 0 && (
                <Select
                  value={supplierFilter}
                  onValueChange={(v) => {
                    setSupplierFilter(v ?? "all");
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-48 bg-card">
                    <SelectValue>
                      {supplierFilter === "all"
                        ? "All Suppliers"
                        : (supplierMap.get(Number(supplierFilter))?.name ??
                          "Supplier")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Suppliers</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search supplier, bill #, note..."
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
                <ReceiptText />
              </EmptyMedia>
              <EmptyTitle>No vendor ledger entries yet</EmptyTitle>
              <EmptyDescription>
                Purchase bills, supplier payouts, and credit notes will appear
                here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        }
      />
    </div>
  );
}
