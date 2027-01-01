import { useMemo } from "react";
import {
  ArrowLeftRight,
  Download,
  Plus,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useDataTable, useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import {
  Badge,
  Button,
  DataTable,
  SectionPageHeader,
  toast,
  type ColumnDef,
} from "xanos/ui";
import type { FinanceTransactionType } from "../../db";
import {
  deleteFinanceTransaction,
  EMPTY_FINANCE_META,
  fetchFinanceMeta,
  fetchFinanceTransactions,
} from "../../lib/financeData";
import {
  exportRowsToCsv,
  FINANCE_TX_TYPE_META,
  formatMoney,
  formatShortDate,
  type FinanceTransactionRow,
} from "../../lib/financeUtils";
import { financePermission } from "../../permission";

export default function FinanceTransactionsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canCreate = financePermission.has("create");
  const canDelete = financePermission.has("delete");

  const table = useDataTable(
    {
      type: "all",
      q: "",
      branch: isOwner ? "all" : String(workspace?.branch.id ?? "all"),
      from: "",
      to: "",
      page: 1,
      pageSize: 15,
    },
    { tabKey: "type" },
  );

  const tab = (table.filters.type || "all") as "all" | FinanceTransactionType;
  const search = table.search;
  const branchFilter = table.filters.branch;
  const page = table.page;
  const pageSize = table.pageSize;

  const dateRange: DateRangeValue = useMemo(() => {
    const from = table.filters.from;
    const to = table.filters.to;
    if (!from && !to) return { preset: "all", from: "", to: "" };
    const presets: DateRangeValue["preset"][] = [
      "today",
      "yesterday",
      "7d",
      "30d",
      "month",
      "last_month",
    ];
    const matched = presets.find((p) => {
      const r = makeDateRangePreset(p);
      return r.from === from && r.to === to;
    });
    return { preset: matched ?? "custom", from, to };
  }, [table.filters.from, table.filters.to]);

  const setDateRange = (next: DateRangeValue) => {
    table.setFilters({ from: next.from, to: next.to });
  };

  const effectiveBranchId = !isOwner
    ? (workspace?.branch.id ?? null)
    : branchFilter !== "all"
      ? Number(branchFilter)
      : null;

  const metaState = useSync(() => fetchFinanceMeta(orgId), [orgId]);
  const txState = useSync(
    () =>
      fetchFinanceTransactions({
        orgId,
        branchId: effectiveBranchId,
        type: tab,
        from: dateRange.from || undefined,
        to: dateRange.to || undefined,
      }),
    [orgId, effectiveBranchId, tab, dateRange.from, dateRange.to],
  );

  const meta = metaState.data ?? EMPTY_FINANCE_META;
  const allRows = txState.data ?? [];

  const accMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const a of meta.accounts) m.set(a.id, a.name);
    return m;
  }, [meta.accounts]);

  const catMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of meta.categories) m.set(c.id, c.name);
    return m;
  }, [meta.categories]);

  const branchMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const b of workspace?.branches ?? []) m.set(b.id, b.name);
    return m;
  }, [workspace?.branches]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter((tx) => {
      const catName = catMap.get(tx.categoryId ?? 0) ?? "";
      const accName = accMap.get(tx.accountId) ?? "";
      return (
        catName.toLowerCase().includes(q) ||
        accName.toLowerCase().includes(q) ||
        (tx.reference?.toLowerCase().includes(q) ?? false) ||
        (tx.note?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allRows, search, catMap, accMap]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, page, pageSize]);

  const totalIncome = rows
    .filter((r) => r.type === "income")
    .reduce((sum, r) => sum + r.amount, 0);
  const totalExpense = rows
    .filter((r) => r.type === "expense")
    .reduce((sum, r) => sum + r.amount, 0);

  const openAdd = (type: FinanceTransactionType) => {
    if (!workspace) return;
    Drawer.open(
      "finance:transaction",
      {
        type,
        branchId: effectiveBranchId ?? workspace.branch.id,
      },
      {
        title:
          type === "expense"
            ? "Record Expense"
            : type === "income"
              ? "Record Income"
              : "Account Transfer",
        onSuccess: () => {
          void txState.reload();
          void metaState.reload();
        },
      },
    );
  };

  const handleDelete = async (tx: FinanceTransactionRow) => {
    await Confirm.danger({
      title: "Delete transaction?",
      description:
        "Account balances will be automatically reversed. This cannot be undone.",
      onConfirm: async () => {
        await deleteFinanceTransaction(tx);
        toast.add({ title: "Transaction deleted.", type: "success" });
        await Promise.all([txState.reload(), metaState.reload()]);
      },
    });
  };

  const handleExport = () => {
    exportRowsToCsv(
      `finance-transactions-${dateRange.from || "all"}-to-${dateRange.to || "all"}.csv`,
      ["Date", "Type", "Category", "Account", "Branch", "Reference", "Note", "Amount"],
      rows.map((tx) => [
        tx.occurredAt.slice(0, 10),
        tx.type,
        tx.type === "transfer"
          ? `To ${accMap.get(tx.toAccountId ?? 0) ?? ""}`
          : (catMap.get(tx.categoryId ?? 0) ?? ""),
        accMap.get(tx.accountId) ?? "",
        branchMap.get(tx.branchId) ?? "",
        tx.reference ?? "",
        tx.note ?? "",
        tx.amount,
      ]),
    );
  };

  const columns = useMemo<ColumnDef<FinanceTransactionRow>[]>(
    () => [
      {
        accessorKey: "occurredAt",
        header: "Date",
        cell: ({ row }) => (
          <span className="text-xs whitespace-nowrap">
            {formatShortDate(row.original.occurredAt)}
          </span>
        ),
      },
      {
        accessorKey: "type",
        header: "Type",
        cell: ({ row }) => {
          const info = FINANCE_TX_TYPE_META[row.original.type];
          return (
            <Badge variant={info.badgeVariant} className="text-[10px]">
              {info.label}
            </Badge>
          );
        },
      },
      {
        id: "details",
        header: "Category / Details",
        cell: ({ row }) => {
          const tx = row.original;
          return (
            <div className="max-w-[260px]">
              <div className="truncate text-xs font-medium">
                {tx.type === "transfer"
                  ? `Transfer → ${accMap.get(tx.toAccountId ?? 0) ?? "Account"}`
                  : (catMap.get(tx.categoryId ?? 0) ?? "Uncategorized")}
              </div>
              {(tx.note || tx.reference) && (
                <div className="truncate text-[11px] text-muted-foreground">
                  {[tx.reference, tx.note].filter(Boolean).join(" · ")}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "account",
        header: "Account",
        cell: ({ row }) => (
          <span className="text-xs">
            {accMap.get(row.original.accountId) ?? "—"}
          </span>
        ),
      },
      {
        id: "branch",
        header: "Branch",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {branchMap.get(row.original.branchId) ?? "—"}
          </span>
        ),
      },
      {
        accessorKey: "amount",
        header: () => <div className="text-right">Amount</div>,
        cell: ({ row }) => {
          const tx = row.original;
          return (
            <div
              className={`text-right font-mono text-xs font-semibold whitespace-nowrap ${
                tx.type === "income"
                  ? "text-emerald-500"
                  : tx.type === "expense"
                    ? "text-rose-500"
                    : ""
              }`}
            >
              {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
              {formatMoney(tx.amount, currency)}
            </div>
          );
        },
      },
      ...(canDelete
        ? [
            {
              id: "actions",
              enableHiding: false,
              meta: {
                headerClassName: "w-12 text-right",
                cellClassName: "text-right",
              },
              header: () => null,
              cell: ({ row }: { row: { original: FinanceTransactionRow } }) => (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => void handleDelete(row.original)}
                  aria-label="Delete transaction"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              ),
            } satisfies ColumnDef<FinanceTransactionRow>,
          ]
        : []),
    ],
    [accMap, catMap, branchMap, currency, canDelete],
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Transactions"
        description="Manage expenses, other income, and internal account transfers"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              disabled={rows.length === 0}
              onClick={handleExport}
            >
              <Download className="mr-1.5 size-3.5" />
              Export CSV
            </Button>
            {canCreate && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={() => openAdd("transfer")}
                >
                  <ArrowLeftRight className="mr-1.5 size-3.5" />
                  Transfer
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9"
                  onClick={() => openAdd("income")}
                >
                  <Plus className="mr-1.5 size-3.5" />
                  Income
                </Button>
                <Button
                  size="sm"
                  className="h-9"
                  onClick={() => openAdd("expense")}
                >
                  <Plus className="mr-1.5 size-3.5" />
                  Expense
                </Button>
              </>
            )}
          </div>
        }
      />

      <DataTable
        table={table}
        columns={columns}
        data={pagedRows}
        totalItems={rows.length}
        getRowId={(r) => String(r.id)}
        isLoading={txState.isLoading && !txState.data}
        tabs={{
          items: [
            { value: "all", label: "All" },
            { value: "expense", label: "Expenses" },
            { value: "income", label: "Income" },
            { value: "transfer", label: "Transfers" },
          ],
        }}
        search={{
          placeholder: "Search note, ref, account...",
        }}
        filters={
          isOwner && workspace.branches.length > 1
            ? [
                {
                  key: "branch",
                  placeholder: "All Branches",
                  options: [
                    { value: "all", label: "All Branches" },
                    ...workspace.branches.map((b) => ({
                      value: String(b.id),
                      label: b.name,
                    })),
                  ],
                },
              ]
            : undefined
        }
        empty={{
          icon: ArrowLeftRight,
          title: "No transactions found",
          description:
            "Try adjusting your filters or record a new expense, income, or transfer.",
        }}
      />

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-4 py-2.5 text-xs">
          <span className="text-muted-foreground">
            Summary ({rows.length} entries) · Income:{" "}
            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              +{formatMoney(totalIncome, currency)}
            </span>{" "}
            · Expenses:{" "}
            <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
              -{formatMoney(totalExpense, currency)}
            </span>
          </span>
          <span
            className={`font-mono font-semibold ${
              totalIncome - totalExpense >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            Net: {formatMoney(totalIncome - totalExpense, currency)}
          </span>
        </div>
      )}
    </div>
  );
}
