import { EmployeeModel } from "../../db";
import { useState } from "react";
import { Check, Plus, Receipt, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
} from "xanos/ui";
import {
  // moved
  EmployeeExpenseClaimModel,
  type ExpenseClaimStatus,
} from "../../db";
import { employeesPermission } from "../../permission";

export default function HrmExpensesPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canPayroll = employeesPermission.has("expenses");
  const canDelete = employeesPermission.has("delete");

  const [tab, setTab] = useState<"all" | ExpenseClaimStatus>("all");

  const state = useSync(async () => {
    if (!orgId) return { claims: [], empMap: new Map<number, string>() };
    const [employees, claims] = await Promise.all([
      EmployeeModel.find({ where: { organization: orgId } }),
      EmployeeExpenseClaimModel.find({ where: { organization: orgId }, order: { id: "desc" } }),
    ]);
    const empMap = new Map<number, string>();
    for (const e of employees) empMap.set(Number(e.id), String(e.name ?? ""));
    return { claims, empMap };
  }, [orgId]);

  const all = state.data?.claims ?? [];
  const rows = tab === "all" ? all : all.filter((c: any) => c.status === tab);

  const setStatus = async (id: number, status: ExpenseClaimStatus) => {
    await EmployeeExpenseClaimModel.update({ where: { id }, data: { status } });
    toast.add({ title: `Claim marked as ${status}.`, type: "success" });
    await state.reload();
  };

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Employee Expenses"
        description="Track, approve, and reimburse staff expense claims"
        actions={
          <Button
            size="sm"
            onClick={() =>
              Drawer.open("employees:claim", { item: null }, {
                title: "New Expense Claim",
                onSuccess: () => void state.reload(),
              })
            }
          >
            <Plus className="mr-1.5 size-4" />
            New Claim
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as "all" | ExpenseClaimStatus)}>
        <TabsList variant="line">
          <TabsTrigger value="all">All ({all.length})</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="paid">Paid</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
        </TabsList>
      </Tabs>

      {rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Receipt /></EmptyMedia>
            <EmptyTitle>No expense claims</EmptyTitle>
            <EmptyDescription>Staff reimbursement requests will appear here.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Claim</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="w-28 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c: any) => (
                <TableRow key={c.id}>
                  <TableCell className="text-xs font-medium">
                    {state.data?.empMap.get(extractRelationId(c.employee)) ?? "Employee"}
                  </TableCell>
                  <TableCell>
                    <div className="text-xs font-medium">{c.title}</div>
                    <div className="text-[11px] text-muted-foreground">{c.category}</div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{c.date}</TableCell>
                  <TableCell>
                    <Badge
                      variant={c.status === "paid" ? "default" : c.status === "rejected" ? "destructive" : "outline"}
                      className="text-[10px] capitalize"
                    >
                      {c.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {currency} {Number(c.amount ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      {canPayroll && c.status === "pending" && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="text-emerald-500"
                          title="Approve"
                          onClick={() => void setStatus(Number(c.id), "approved")}
                        >
                          <Check className="size-3.5" />
                        </Button>
                      )}
                      {canPayroll && c.status === "approved" && (
                        <Button size="xs" onClick={() => void setStatus(Number(c.id), "paid")}>
                          Pay
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() =>
                            void Confirm.danger({
                              title: `Delete claim "${c.title}"?`,
                              onConfirm: async () => {
                                await EmployeeExpenseClaimModel.delete({ where: { id: Number(c.id) } });
                                toast.add({ title: "Claim deleted.", type: "success" });
                                await state.reload();
                              },
                            })
                          }
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
