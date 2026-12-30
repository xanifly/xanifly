import { useEffect, useMemo, useState } from "react";
import { Banknote, Eye, Loader2, Plus, Printer, Receipt, RotateCcw, Search } from "lucide-react";
import { useSync } from "xansync";
import { Auth, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Finance } from "@xanos/finance/ledger";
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
  Label,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
  type ColumnDef,
} from "xanos/ui";
import {
  collectPosSaleDue,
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

  // Pay Due right-side drawer state
  const [dueSale, setDueSale] = useState<PosSaleRow | null>(null);
  const [duePayText, setDuePayText] = useState("");
  const [dueNote, setDueNote] = useState("");
  const [dueSaving, setDueSaving] = useState(false);
  const [dueAccountId, setDueAccountId] = useState("");

  const financeAccountsState = useSync(
    () => (dueSale && orgId ? Finance.listActiveAccounts(orgId) : Promise.resolve([])),
    [dueSale?.id, orgId],
  );
  const financeAccounts = financeAccountsState.data ?? [];
  const selectedDueAccount = useMemo(
    () =>
      financeAccounts.find((a) => String(a.id) === dueAccountId) ??
      financeAccounts.find((a) => a.isDefault) ??
      financeAccounts[0] ??
      null,
    [financeAccounts, dueAccountId],
  );

  useEffect(() => {
    if (!dueAccountId && selectedDueAccount) {
      setDueAccountId(String(selectedDueAccount.id));
    }
  }, [dueAccountId, selectedDueAccount]);

  const openPayDue = (sale: PosSaleRow) => {
    setDueSale(sale);
    setDuePayText(String(sale.dueAmount));
    setDueNote("");
  };

  const handleConfirmDuePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dueSale) return;
    const amt = Number(duePayText || "0");
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.add({ title: "Enter a valid amount.", type: "error" });
      return;
    }
    setDueSaving(true);
    try {
      const pm =
        selectedDueAccount?.type === "bank"
          ? "bank"
          : selectedDueAccount?.type === "mfs"
            ? "mobile_banking"
            : "cash";
      await collectPosSaleDue({
        orgId,
        branchId,
        userId: user.id,
        sale: dueSale,
        amount: amt,
        financeAccountId: selectedDueAccount?.id ?? null,
        paymentMethod: pm,
        note: dueNote,
      });
      toast.add({
        title: `Payment received for ${dueSale.receiptNumber}.`,
        type: "success",
      });
      setDueSale(null);
      await reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to record payment.",
        type: "error",
      });
    } finally {
      setDueSaving(false);
    }
  };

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
          headerClassName: "w-48 text-right",
          cellClassName: "text-right",
        },
        header: () => null,
        cell: ({ row }) => (
          <div className="inline-flex items-center justify-end gap-1">
            {row.original.status === "completed" &&
              row.original.dueAmount > 0.009 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2 text-xs text-emerald-700 dark:text-emerald-400"
                  onClick={() => openPayDue(row.original)}
                >
                  <Banknote className="size-3" />
                  Pay Due
                </Button>
              )}
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              title="View / Edit Order"
              onClick={() =>
                Drawer.open(
                  "orders:view",
                  {
                    orderId: row.original.id,
                    onUpdated: () => void reload(),
                    onDeleted: () => void reload(),
                  },
                  { title: row.original.receiptNumber },
                )
              }
            >
              <Eye className="size-3.5" />
            </Button>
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

      <Sheet
        open={Boolean(dueSale)}
        onOpenChange={(open) => {
          if (!open && !dueSaving) setDueSale(null);
        }}
      >
        <SheetContent
          side="right"
          className="flex h-full w-full max-w-sm flex-col gap-0 p-0"
        >
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle className="text-base">
              Receive Due Payment
            </SheetTitle>
            {dueSale && (
              <p className="text-xs text-muted-foreground">
                {dueSale.receiptNumber} · {dueSale.customerName}
              </p>
            )}
          </SheetHeader>

          {dueSale && (
            <form
              onSubmit={handleConfirmDuePayment}
              className="flex min-h-0 flex-1 flex-col justify-between"
            >
              <div className="flex flex-col gap-4 p-5">
                <div className="rounded-lg bg-muted/50 px-3.5 py-3">
                  <div className="text-[11px] text-muted-foreground">
                    Remaining Due
                  </div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-rose-600 dark:text-rose-400">
                    {formatMoney(dueSale.dueAmount, currency)}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">
                      Deposit to
                    </Label>
                    <button
                      type="button"
                      onClick={() =>
                        Drawer.open(
                          "finance:account",
                          { account: null },
                          {
                            title: "New Payment Account",
                            onSuccess: async (saved?: any) => {
                              await financeAccountsState.reload();
                              if (saved?.id) {
                                setDueAccountId(String(saved.id));
                              }
                            },
                          },
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                    >
                      <Plus className="size-3" />
                      Add account
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {financeAccounts.map((acc) => {
                      const active = selectedDueAccount?.id === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => setDueAccountId(String(acc.id))}
                          className={`inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border bg-card px-3 text-xs font-medium transition-all ${
                            active
                              ? "border-ring text-foreground ring-[3px] ring-ring/25"
                              : "border-input text-muted-foreground hover:border-foreground/25 hover:text-foreground"
                          }`}
                        >
                          <span className="max-w-[120px] truncate">
                            {acc.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pos-due-amount" className="text-xs text-muted-foreground">
                    Amount ({currency})
                  </Label>
                  <Input
                    id="pos-due-amount"
                    type="number"
                    min="0.01"
                    max={dueSale.dueAmount}
                    step="0.01"
                    value={duePayText}
                    onChange={(e) => setDuePayText(e.target.value)}
                    className="h-9 font-mono font-semibold"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="pos-due-note" className="text-xs text-muted-foreground">
                    Note (optional)
                  </Label>
                  <Textarea
                    id="pos-due-note"
                    rows={2}
                    value={dueNote}
                    onChange={(e) => setDueNote(e.target.value)}
                    placeholder="Payment note or TrxID..."
                    className="resize-none"
                  />
                </div>
              </div>

              <div className="border-t p-4">
                <Button
                  type="submit"
                  disabled={dueSaving || !selectedDueAccount}
                  className="h-10 w-full"
                >
                  {dueSaving ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Confirm Payment"
                  )}
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
