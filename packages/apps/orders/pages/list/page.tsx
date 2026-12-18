import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  Search,
  ShoppingBag,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Empty,
  EmptyContent,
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
import type { OrderSource } from "../../db";
import {
  EMPTY_ORDER_META,
  EMPTY_PAGINATED_ORDERS,
  fetchOrderMeta,
  fetchPaginatedOrders,
} from "../../lib/orderData";
import {
  ORDER_PAYMENT_STATUS_META,
  ORDER_SOURCE_META,
  ORDER_STATUS_META,
  formatDateTime,
  formatMoney,
  getOrderSourceMeta,
  type OrderRow,
} from "../../lib/orderUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { OrderDetailDrawer } from "../../partials/OrderDetailDrawer";
import { OrderDrawer } from "../../partials/OrderDrawer";
import { ordersPermission } from "../../permission";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "returned", label: "Returned" },
] as const;

const PAGE_SIZE = 20;

export default function OrdersListPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const orgName = workspace?.org.name ?? "Store";
  const branchName = workspace?.branch.name ?? "Main Branch";
  const currency = workspace?.org.currency || "BDT";

  const canCreate = ordersPermission.has("create");
  const canManage = ordersPermission.has("manage");
  const canCancel = ordersPermission.has("cancel");
  const canDelete = ordersPermission.has("delete");

  const [scope, setScope] = useState<"branch" | "all">("branch");
  const [statusTab, setStatusTab] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<OrderRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const metaState = useSync(
    () =>
      orgId
        ? fetchOrderMeta(orgId, branchId)
        : Promise.resolve(EMPTY_ORDER_META),
    [orgId, branchId],
  );

  const listState = useSync(
    () =>
      orgId
        ? fetchPaginatedOrders({
            orgId,
            branchId: scope === "branch" ? branchId : undefined,
            page,
            pageSize: PAGE_SIZE,
            statusTab,
            sourceFilter,
            searchQuery: debouncedSearch,
          })
        : Promise.resolve(EMPTY_PAGINATED_ORDERS),
    [orgId, branchId, scope, page, statusTab, sourceFilter, debouncedSearch],
  );

  const branchNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of metaState.data?.branches ?? []) {
      map.set(b.id, b.name);
    }
    return map;
  }, [metaState.data?.branches]);

  const data = listState.data ?? EMPTY_PAGINATED_ORDERS;
  const rows = data.orders;
  const loading = listState.isLoading && rows.length === 0;

  const openDetail = (order: OrderRow) => {
    setActiveOrder(order);
    setDetailOpen(true);
  };

  return (
    <div className="space-y-5 pb-8">
      <SectionPageHeader
        title="All Orders"
        description={`Browse and manage POS, online, phone & social orders (${data.total}).`}
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={scope}
              onValueChange={(v) => {
                setScope(v as "branch" | "all");
                setPage(1);
              }}
            >
              <SelectTrigger className="h-9 w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="branch">{branchName}</SelectItem>
                <SelectItem value="all">All Branches</SelectItem>
              </SelectContent>
            </Select>
            {canCreate && (
              <Button
                size="sm"
                className="h-9"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New Order
              </Button>
            )}
          </div>
        }
      />

      {/* Status Tabs */}
      <div className="overflow-x-auto pb-1">
        <Tabs
          value={statusTab}
          onValueChange={(v) => {
            setStatusTab(v);
            setPage(1);
          }}
        >
          <TabsList>
            {STATUS_TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Search order #, customer, phone, tracking..."
            className="h-9 pl-9"
          />
        </div>
        <Select
          value={sourceFilter}
          onValueChange={(v) => {
            if (!v) return;
            setSourceFilter(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="h-9 w-40">
            <SelectValue placeholder="All Channels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Channels</SelectItem>
            {(Object.keys(ORDER_SOURCE_META) as OrderSource[]).map((s) => (
              <SelectItem key={s} value={s}>
                {getOrderSourceMeta(s).label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Empty className="rounded-xl border border-dashed py-16">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ShoppingBag className="h-5 w-5" />
            </EmptyMedia>
            <EmptyTitle>No orders found</EmptyTitle>
            <EmptyDescription>
              Try changing filters or create a new order. Completed POS sales
              will also appear here automatically.
            </EmptyDescription>
          </EmptyHeader>
          {canCreate && (
            <EmptyContent>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                New Order
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Channel</TableHead>
                {scope === "all" && <TableHead>Branch</TableHead>}
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((o) => {
                const st = ORDER_STATUS_META[o.status];
                const src = getOrderSourceMeta(o.source);
                const pay = ORDER_PAYMENT_STATUS_META[o.paymentStatus];
                return (
                  <TableRow
                    key={o.id}
                    className="cursor-pointer hover:bg-muted/40"
                    onClick={() => openDetail(o)}
                  >
                    <TableCell className="font-mono text-xs font-semibold">
                      <div>{o.orderNumber}</div>
                      {o.trackingCode && (
                        <div className="font-sans text-[11px] font-normal text-muted-foreground">
                          {o.courierName ? `${o.courierName}: ` : ""}
                          {o.trackingCode}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-sm">
                        {o.customerName}
                      </div>
                      {o.customerPhone && (
                        <div className="text-xs text-muted-foreground">
                          {o.customerPhone}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={`text-[11px] font-medium ${src.tone}`}
                      >
                        {src.label}
                      </Badge>
                    </TableCell>
                    {scope === "all" && (
                      <TableCell>
                        <Badge variant="outline" className="text-[11px]">
                          {branchNameMap.get(o.branchId) ?? "Branch"}
                        </Badge>
                      </TableCell>
                    )}
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={`text-[11px] font-medium ${st.tone}`}
                      >
                        {st.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={`text-[11px] font-medium ${pay.tone}`}
                      >
                        {pay.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      <div>{formatMoney(o.grandTotal, currency)}</div>
                      {o.dueAmount > 0.01 && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400">
                          Due {formatMoney(o.dueAmount, currency)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(o.createdAt)}
                    </TableCell>
                    <TableCell
                      className="text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openDetail(o)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {data.pages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Page {data.page} of {data.pages} ({data.total} orders)
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="mr-1 h-3.5 w-3.5" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              disabled={page >= data.pages}
              onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
            >
              Next
              <ChevronRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}

      <OrderDrawer
        open={createOpen}
        onOpenChange={setCreateOpen}
        orgId={orgId}
        branchId={branchId}
        userId={Number(user.id ?? 0)}
        currency={currency}
        meta={metaState.data ?? EMPTY_ORDER_META}
        onSaved={() => {
          listState.reload();
          metaState.reload();
        }}
      />

      <OrderDetailDrawer
        open={detailOpen}
        onOpenChange={setDetailOpen}
        order={activeOrder}
        orgId={orgId}
        orgName={orgName}
        branchName={
          activeOrder
            ? (branchNameMap.get(activeOrder.branchId) ?? branchName)
            : branchName
        }
        userId={Number(user.id ?? 0)}
        currency={currency}
        canManage={canManage}
        canCancel={canCancel}
        canDelete={canDelete}
        onUpdated={(updated) => {
          setActiveOrder(updated);
          listState.reload();
        }}
        onDeleted={() => {
          setActiveOrder(null);
          listState.reload();
        }}
      />
    </div>
  );
}
