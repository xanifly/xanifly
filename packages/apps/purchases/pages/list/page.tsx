import { useState } from "react";
import { ClipboardList, Plus, Search } from "lucide-react";
import { useSync } from "xansync";
import { Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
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
import type { PurchaseStatus } from "../../db";
import { fetchPurchases } from "../../lib/purchaseData";
import {
  formatMoney,
  formatShortDate,
  PURCHASE_PAYMENT_META,
  PURCHASE_STATUS_META,
} from "../../lib/purchaseUtils";
import { purchasesPermission } from "../../permission";

export default function PurchasesListPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const isOwner = Boolean(workspace?.org.isOwner);
  const currency = workspace?.org.currency ?? "BDT";
  const canCreate = purchasesPermission.has("create");

  const [tab, setTab] = useState<"all" | PurchaseStatus>("all");
  const [search, setSearch] = useState("");

  const state = useSync(
    () =>
      fetchPurchases({
        orgId,
        branchId: isOwner ? null : (workspace?.branch.id ?? null),
        status: tab,
      }),
    [orgId, isOwner, workspace?.branch.id, tab],
  );

  const q = search.trim().toLowerCase();
  const rows = (state.data ?? []).filter((po) =>
    q
      ? po.poNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q)
      : true,
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Purchase Orders"
        description="Manage supplier POs, stock receiving, and payments"
        actions={
          canCreate && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "purchases:create",
                  { branchId: workspace.branch.id },
                  { onSuccess: () => void state.reload() },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              New PO
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "all" | PurchaseStatus)}
        >
          <TabsList variant="line">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="draft">Draft</TabsTrigger>
            <TabsTrigger value="ordered">Ordered</TabsTrigger>
            <TabsTrigger value="received">Received</TabsTrigger>
            <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-60">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search PO # or supplier..."
            className="h-9 pl-8 text-xs"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ClipboardList />
            </EmptyMedia>
            <EmptyTitle>No purchase orders</EmptyTitle>
            <EmptyDescription>
              Create a new purchase order to restock branch inventory.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PO #</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="hidden md:table-cell">Date</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((po) => (
                <TableRow
                  key={po.id}
                  className="cursor-pointer"
                  onClick={() =>
                    Drawer.open(
                      "purchases:view",
                      { purchase: po },
                      {
                        title: po.poNumber,
                        onSuccess: () => void state.reload(),
                      },
                    )
                  }
                >
                  <TableCell className="font-mono text-xs font-semibold">
                    {po.poNumber}
                  </TableCell>
                  <TableCell className="text-xs">{po.supplierName}</TableCell>
                  <TableCell>
                    <Badge
                      variant={PURCHASE_STATUS_META[po.status].variant}
                      className="text-[10px]"
                    >
                      {PURCHASE_STATUS_META[po.status].label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={PURCHASE_PAYMENT_META[po.paymentStatus].variant}
                      className="text-[10px]"
                    >
                      {PURCHASE_PAYMENT_META[po.paymentStatus].label}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                    {formatShortDate(po.createdAt)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {formatMoney(po.totalAmount, currency)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-rose-500">
                    {formatMoney(po.dueAmount, currency)}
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
