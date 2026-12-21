import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Download,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  DateRangeFilter,
  makeDateRangePreset,
  type DateRangeValue,
} from "@xanos/inventory/date-range";
import {
  Badge,
  Button,
  Card,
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
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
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

  const [tab, setTab] = useState<"all" | FinanceTransactionType>("all");
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState<string>(
    isOwner ? "all" : String(workspace?.branch.id ?? ""),
  );
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    makeDateRangePreset("month"),
  );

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
        from: dateRange.from,
        to: dateRange.to,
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

  const q = search.trim().toLowerCase();
  const rows = q
    ? allRows.filter((tx) => {
        const catName = catMap.get(tx.categoryId ?? 0) ?? "";
        const accName = accMap.get(tx.accountId) ?? "";
        return (
          catName.toLowerCase().includes(q) ||
          accName.toLowerCase().includes(q) ||
          (tx.reference?.toLowerCase().includes(q) ?? false) ||
          (tx.note?.toLowerCase().includes(q) ?? false)
        );
      })
    : allRows;

  const totalIncome = rows
    .filter((r) => r.type === "income")
    .reduce((sum, r) => sum + r.amount, 0);
  const totalExpense = rows
    .filter((r) => r.type === "expense")
    .reduce((sum, r) => sum + r.amount, 0);

  if (!workspace) return null;

  const openAdd = (type: FinanceTransactionType) => {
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
      `finance-transactions-${dateRange.from}-to-${dateRange.to}.csv`,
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

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Transactions"
        description="Manage expenses, other income, and internal account transfers"
        actions={
          <div className="flex flex-wrap items-center gap-2">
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "all" | FinanceTransactionType)}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="expense">Expenses</TabsTrigger>
            <TabsTrigger value="income">Income</TabsTrigger>
            <TabsTrigger value="transfer">Transfers</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search note, ref, account..."
              className="h-9 pl-8 text-xs"
            />
          </div>

          {isOwner && workspace.branches.length > 1 && (
            <Select
              value={branchFilter}
              onValueChange={(v) => setBranchFilter(v ?? "all")}
            >
              <SelectTrigger className="h-9 w-36">
                <SelectValue>
                  {branchFilter === "all"
                    ? "All Branches"
                    : (branchMap.get(Number(branchFilter)) ?? "Branch")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Branches</SelectItem>
                {workspace.branches.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <DateRangeFilter value={dateRange} onChange={setDateRange} />
        </div>
      </div>

      {rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ArrowLeftRight />
            </EmptyMedia>
            <EmptyTitle>No transactions found</EmptyTitle>
            <EmptyDescription>
              Try adjusting your filters or record a new expense, income, or
              transfer.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Category / Details</TableHead>
                <TableHead>Account</TableHead>
                <TableHead className="hidden md:table-cell">Branch</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                {canDelete && <TableHead className="w-12" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((tx) => {
                const info = FINANCE_TX_TYPE_META[tx.type];
                return (
                  <TableRow key={tx.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatShortDate(tx.occurredAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={info.badgeVariant} className="text-[10px]">
                        {info.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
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
                    </TableCell>
                    <TableCell className="text-xs">
                      {accMap.get(tx.accountId) ?? "—"}
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {branchMap.get(tx.branchId) ?? "—"}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono text-xs font-semibold whitespace-nowrap ${
                        tx.type === "income"
                          ? "text-emerald-500"
                          : tx.type === "expense"
                            ? "text-rose-500"
                            : ""
                      }`}
                    >
                      {tx.type === "income"
                        ? "+"
                        : tx.type === "expense"
                          ? "-"
                          : ""}
                      {formatMoney(tx.amount, currency)}
                    </TableCell>
                    {canDelete && (
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => void handleDelete(tx)}
                          aria-label="Delete transaction"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter className="bg-muted/60 font-semibold">
              <TableRow>
                <TableCell colSpan={5} className="text-xs">
                  Summary ({rows.length} entries) · Income:{" "}
                  <span className="font-mono text-emerald-500">
                    +{formatMoney(totalIncome, currency)}
                  </span>{" "}
                  · Expenses:{" "}
                  <span className="font-mono text-rose-500">
                    -{formatMoney(totalExpense, currency)}
                  </span>
                </TableCell>
                <TableCell
                  className={`text-right font-mono text-xs ${
                    totalIncome - totalExpense >= 0
                      ? "text-emerald-500"
                      : "text-rose-500"
                  }`}
                >
                  {formatMoney(totalIncome - totalExpense, currency)}
                </TableCell>
                {canDelete && <TableCell />}
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      )}
    </div>
  );
}
