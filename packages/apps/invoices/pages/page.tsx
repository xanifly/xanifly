import { ArrowRight, CheckCircle2, FileText, Plus, Wallet } from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Drawer, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  KpiCard,
  SectionPageHeader,
  Skeleton,
} from "xanos/ui";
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

  const state = useSync(
    () =>
      fetchInvoices({
        orgId,
        branchId: isOwner ? null : (workspace?.branch.id ?? null),
        docType: "all",
      }),
    [orgId, isOwner, workspace?.branch.id],
  );

  const all = state.data ?? [];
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
  const listHref = `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/invoices/list`;
  const recent = all.slice(0, 8);
  const isLoading = state.isLoading && !state.data;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Invoices & Quotations"
        description="Billing summary, receivables & recent client documents"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(listHref)}
            >
              All Documents
              <ArrowRight className="ml-1.5 size-3.5" />
            </Button>
            {canCreate && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    Drawer.open(
                      "invoices:create",
                      { docType: "quotation", branchId: workspace.branch.id },
                      {
                        title: "New Quotation",
                        onSuccess: () => void state.reload(),
                      },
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
                      {
                        title: "New Invoice",
                        onSuccess: () => void state.reload(),
                      },
                    )
                  }
                >
                  <Plus className="mr-1.5 size-4" />
                  Invoice
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Total Billed"
          value={formatMoney(billed, currency)}
          icon={FileText}
          tone="sky"
          isLoading={isLoading}
          onClick={() => navigate(`${listHref}?type=invoice`)}
        />
        <KpiCard
          title="Collected"
          value={formatMoney(received, currency)}
          icon={CheckCircle2}
          tone="emerald"
          tintValue
          isLoading={isLoading}
          onClick={() => navigate(`${listHref}?type=invoice&status=paid`)}
        />
        <KpiCard
          title="Receivable Due"
          value={formatMoney(receivable, currency)}
          icon={Wallet}
          tone="rose"
          tintValue={receivable > 0}
          isLoading={isLoading}
          onClick={() => navigate(`${listHref}?type=invoice&status=sent`)}
        />
        <KpiCard
          title="Quotations"
          value={quotes}
          icon={FileText}
          tone="violet"
          isLoading={isLoading}
          onClick={() => navigate(`${listHref}?type=quotation`)}
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-sm font-semibold">
              Recent Documents
            </CardTitle>
            <CardDescription className="text-xs">
              Latest invoices & quotations across your workspace
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(listHref)}
          >
            View All
            <ArrowRight className="ml-1 size-3.5" />
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <Empty className="py-10">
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
            <div className="divide-y">
              {recent.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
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
                  className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-muted/30"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold">
                        {inv.invoiceNumber}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-[10px] capitalize"
                      >
                        {inv.docType}
                      </Badge>
                      <Badge
                        variant={INVOICE_STATUS_META[inv.status].variant}
                        className="text-[10px]"
                      >
                        {INVOICE_STATUS_META[inv.status].label}
                      </Badge>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-muted-foreground">
                      {inv.customerName} · {formatShortDate(inv.issueDate)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-xs font-semibold">
                      {formatMoney(inv.totalAmount, currency)}
                    </div>
                    {inv.dueAmount > 0 && (
                      <div className="font-mono text-[11px] text-rose-500">
                        Due {formatMoney(inv.dueAmount, currency)}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
