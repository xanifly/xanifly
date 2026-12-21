import { useState } from "react";
import { FileText, Plus, Search } from "lucide-react";
import { useSync } from "xansync";
import { Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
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
} from "xanos/ui";
import type { InvoiceDocType } from "../db";
import {
  fetchInvoices,
  formatMoney,
  formatShortDate,
  INVOICE_STATUS_META,
} from "../lib/invoiceData";
import { invoicesPermission } from "../permission";

export default function InvoicesOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canCreate = invoicesPermission.has("create");

  const [docType, setDocType] = useState<"all" | InvoiceDocType>("all");
  const [search, setSearch] = useState("");

  const state = useSync(
    () =>
      fetchInvoices({
        orgId,
        branchId: isOwner ? null : (workspace?.branch.id ?? null),
        docType,
      }),
    [orgId, isOwner, workspace?.branch.id, docType],
  );

  const all = state.data ?? [];
  const q = search.trim().toLowerCase();
  const rows = q
    ? all.filter(
        (r) =>
          r.invoiceNumber.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q),
      )
    : all;

  const billed = all
    .filter((i) => i.docType === "invoice" && i.status !== "cancelled")
    .reduce((s, i) => s + i.totalAmount, 0);
  const received = all
    .filter((i) => i.docType === "invoice" && i.status !== "cancelled")
    .reduce((s, i) => s + i.paidAmount, 0);
  const receivable = all
    .filter((i) => i.docType === "invoice" && i.status !== "cancelled")
    .reduce((s, i) => s + i.dueAmount, 0);
  const quotes = all.filter((i) => i.docType === "quotation").length;

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Invoices & Quotations"
        description="Create professional B2B invoices, quotations & track payments"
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
                    { title: "New Quotation", onSuccess: () => void state.reload() },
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
                    { title: "New Invoice", onSuccess: () => void state.reload() },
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

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Total Billed</span>
            <div className="mt-1 font-mono text-xl font-bold">
              {formatMoney(billed, currency)}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Collected</span>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-500">
              {formatMoney(received, currency)}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Receivable Due</span>
            <div className="mt-1 font-mono text-xl font-bold text-rose-500">
              {formatMoney(receivable, currency)}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Quotations</span>
            <div className="mt-1 font-mono text-xl font-bold">{quotes}</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={docType}
          onValueChange={(v) => setDocType(v as "all" | InvoiceDocType)}
        >
          <TabsList variant="line">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="invoice">Invoices</TabsTrigger>
            <TabsTrigger value="quotation">Quotations</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-60">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice # or client..."
            className="h-9 pl-8 text-xs"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileText />
            </EmptyMedia>
            <EmptyTitle>No documents yet</EmptyTitle>
            <EmptyDescription>
              Create your first invoice or quotation to get started.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Issued</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((inv) => (
                <TableRow
                  key={inv.id}
                  className="cursor-pointer"
                  onClick={() =>
                    Drawer.open(
                      "invoices:view",
                      { invoice: inv },
                      {
                        title: inv.invoiceNumber,
                        onSuccess: () => void state.reload(),
                      },
                    )
                  }
                >
                  <TableCell className="font-mono text-xs font-semibold">
                    {inv.invoiceNumber}
                  </TableCell>
                  <TableCell className="text-xs">{inv.customerName}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {inv.docType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={INVOICE_STATUS_META[inv.status].variant}
                      className="text-[10px]"
                    >
                      {INVOICE_STATUS_META[inv.status].label}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                    {formatShortDate(inv.issueDate)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {formatMoney(inv.totalAmount, currency)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-rose-500">
                    {formatMoney(inv.dueAmount, currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
