import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CreditCard } from "lucide-react";
import { useSync } from "xansync";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Auth } from "@/auth/session";
import { WalletTransactionModel } from "../../../../xansql/main";

export default function AccountTransactionsPage() {
  const user = Auth.data()!;
  const [typeFilter, setTypeFilter] = useState("all");

  const { data, isLoading } = useSync(async () => {
    const rows = await WalletTransactionModel.find({
      where: { user: user.id },
      select: {
        id: true,
        type: true,
        amount: true,
        balanceAfter: true,
        currency: true,
        status: true,
        provider: true,
        description: true,
        createdAt: true,
        organization: { id: true, name: true },
      },
      order: { id: "desc" },
      limit: { take: 50, skip: 0 },
    });
    return rows as any[];
  }, [user.id]);

  const transactions = useMemo(() => {
    const all = data ?? [];
    if (typeFilter === "all") return all;
    return all.filter((tx) => tx.type === typeFilter);
  }, [data, typeFilter]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
        <p className="text-sm text-muted-foreground">
          Review wallet recharges, starter credits, refunds, and metered
          deductions.
        </p>
      </div>

      <Card className="shadow-none">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3 sm:flex-row">
        <div className="flex flex-col gap-1">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="size-4 text-muted-foreground" />
            Transactions
          </CardTitle>
          <CardDescription>
            Recharges, starter credits, refunds, and metered billing
            deductions.
          </CardDescription>
        </div>

        <Select
          value={typeFilter}
          onValueChange={(v) => v && setTypeFilter(v)}
        >
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="shadow-none">
            <SelectGroup>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="recharge">Recharge</SelectItem>
              <SelectItem value="usage">Usage</SelectItem>
              <SelectItem value="bonus">Bonus</SelectItem>
              <SelectItem value="refund">Refund</SelectItem>
              <SelectItem value="adjustment">Adjustment</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="flex flex-col gap-2">
            {[0, 1, 2, 3].map((idx) => (
              <Skeleton key={idx} className="h-10 w-full rounded-md" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <Empty className="border py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CreditCard />
              </EmptyMedia>
              <EmptyTitle>No transactions yet</EmptyTitle>
              <EmptyDescription>
                Wallet recharges, starter credits, and billing charges will
                appear here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Balance</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((tx) => {
                const isCredit =
                  tx.type === "recharge" ||
                  tx.type === "bonus" ||
                  tx.type === "refund";
                const desc =
                  tx.description ??
                  (tx.organization?.name ? tx.organization.name : "—");
                return (
                  <TableRow key={tx.id}>
                    <TableCell className="font-medium capitalize">
                      <span className="inline-flex items-center gap-1.5">
                        {isCredit ? (
                          <ArrowDownLeft className="size-3.5 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="size-3.5 text-muted-foreground" />
                        )}
                        {tx.type}
                      </span>
                    </TableCell>
                    <TableCell
                      title={desc}
                      className="max-w-[200px] truncate text-muted-foreground"
                    >
                      {desc}
                    </TableCell>
                    <TableCell className="font-mono">
                      {isCredit ? "+" : "-"}
                      {Number(tx.amount ?? 0).toFixed(2)} {tx.currency}
                    </TableCell>
                    <TableCell className="font-mono text-muted-foreground">
                      {Number(tx.balanceAfter ?? 0).toFixed(2)} {tx.currency}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {tx.status}
                      </Badge>
                    </TableCell>
                    <TableCell
                      title={new Date(tx.createdAt).toLocaleString()}
                      className="text-right text-muted-foreground"
                    >
                      {new Date(tx.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
    </div>
  );
}
