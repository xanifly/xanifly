import { useMemo, useState } from "react";
import { Activity, Cpu, Database } from "lucide-react";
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
import { UserUsageModel } from "../../../../xansql/main";

export default function AccountUsagePage() {
  const user = Auth.data()!;
  const [typeFilter, setTypeFilter] = useState("all");

  const { data, isLoading } = useSync(async () => {
    const rows = await UserUsageModel.find({
      where: { user: user.id },
      select: {
        id: true,
        type: true,
        model: true,
        quantity: true,
        cost: true,
        currency: true,
        createdAt: true,
        organization: { id: true, name: true },
        branch: { id: true, name: true },
      },
      order: { id: "desc" },
      limit: { take: 50, skip: 0 },
    });
    return rows as any[];
  }, [user.id]);

  const summary = useMemo(() => {
    let totalCost = 0;
    let dbUnits = 0;
    let aiUnits = 0;
    for (const row of data ?? []) {
      totalCost += Number(row.cost ?? 0);
      if (row.type === "db_read" || row.type === "db_write") {
        dbUnits += Number(row.quantity ?? 0);
      } else {
        aiUnits += Number(row.quantity ?? 0);
      }
    }
    return { totalCost, dbUnits, aiUnits };
  }, [data]);

  const usages = useMemo(() => {
    const all = data ?? [];
    if (typeFilter === "all") return all;
    return all.filter((u) => u.type === typeFilter);
  }, [data, typeFilter]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Usage</h1>
        <p className="text-sm text-muted-foreground">
          Monitor database queries and AI consumption billed every 15 minutes.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Total Metered Cost</CardDescription>
            <Activity className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-semibold tracking-tight">
                ${summary.totalCost.toFixed(4)}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              Last {(data ?? []).length} usage cycles
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Database Queries</CardDescription>
            <Database className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-semibold tracking-tight">
                {summary.dbUnits.toLocaleString()}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              Read &amp; write operations
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>AI Consumption</CardDescription>
            <Cpu className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <div className="text-2xl font-semibold tracking-tight">
                {summary.aiUnits.toLocaleString()}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              Tokens &amp; voice seconds
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-none">
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 sm:flex-row">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2">
              <Activity className="size-4 text-muted-foreground" />
              Usage Logs
            </CardTitle>
            <CardDescription>
              Database queries and AI usage metered every 15 minutes across your
              organizations.
            </CardDescription>
          </div>

          <Select
            value={typeFilter}
            onValueChange={(v) => v && setTypeFilter(v)}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="shadow-none">
              <SelectGroup>
                <SelectItem value="all">All categories</SelectItem>
                <SelectItem value="db_read">DB Read</SelectItem>
                <SelectItem value="db_write">DB Write</SelectItem>
                <SelectItem value="ai_input_token">AI Input Token</SelectItem>
                <SelectItem value="ai_output_token">AI Output Token</SelectItem>
                <SelectItem value="ai_voice_second">AI Voice Second</SelectItem>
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
          ) : usages.length === 0 ? (
            <Empty className="border py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Activity />
                </EmptyMedia>
                <EmptyTitle>No usage records yet</EmptyTitle>
                <EmptyDescription>
                  Metered database and AI consumption will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Cost</TableHead>
                  <TableHead className="text-right">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usages.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="max-w-[180px] truncate font-medium">
                      {u.organization?.name ?? "Personal"}
                      {u.branch?.name ? (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          · {u.branch.name}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="uppercase">
                        {u.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[140px] truncate font-mono text-muted-foreground">
                      {u.model ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono">
                      {Number(u.quantity ?? 0).toLocaleString()}
                    </TableCell>
                    <TableCell className="font-mono">
                      ${Number(u.cost ?? 0).toFixed(4)}
                    </TableCell>
                    <TableCell
                      title={new Date(u.createdAt).toLocaleString()}
                      className="text-right text-muted-foreground"
                    >
                      {new Date(u.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
