import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  PackageCheck,
  Plus,
  Truck,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Auth, Drawer, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Bar,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardSparkline,
  CardTitle,
  CartesianGrid,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  XAxis,
  YAxis,
  toast,
  type ChartConfig,
} from "xanos/ui";
import type { ShipmentStatus } from "../db";
import {
  EMPTY_SHIPMENT_META,
  fetchAllShipmentsSummary,
  fetchShipmentMeta,
  updateShipment,
} from "../lib/shipmentData";
import {
  SHIPMENT_COURIERS,
  SHIPMENT_STATUS_META,
  formatDateTime,
  formatMoney,
  type ShipmentRow,
} from "../lib/shipmentUtils";
import { ShipmentDrawer } from "../partials/ShipmentDrawer";
import { shipmentsPermission } from "../permission";

const COURIER_CHART_CONFIG = {
  count: {
    label: "Parcels",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

function buildBuckets(values: number[], size = 8): number[] {
  if (values.length === 0) return [0, 0, 0, 0, 0, 0, 0, 0];
  if (values.length <= size) return values;
  const out: number[] = [];
  const step = values.length / size;
  for (let i = 0; i < size; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    const slice = values.slice(start, end);
    out.push(Number(slice.reduce((acc, v) => acc + v, 0).toFixed(2)));
  }
  return out;
}

export default function ShipmentsOverviewPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const orgName = workspace?.org.name ?? "Store";
  const branchName = workspace?.branch.name ?? "Main Branch";
  const currency = workspace?.org.currency || "BDT";
  const baseHref = workspace
    ? `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/shipments`
    : "/shipments";

  const canCreate = shipmentsPermission.has("create");
  const canManage = shipmentsPermission.has("manage");
  const canDelete = shipmentsPermission.has("delete");

  const isOwner = Boolean(workspace?.org.isOwner);
  const allowedBranches = useMemo(
    () =>
      isOwner
        ? (workspace?.branches ?? [])
        : (workspace?.branches ?? []).filter((b) => b.id === branchId),
    [isOwner, workspace?.branches, branchId],
  );
  const allowedBranchIds = useMemo(
    () => (isOwner ? undefined : allowedBranches.map((b) => b.id)),
    [isOwner, allowedBranches],
  );
  const canSwitchBranch = isOwner || allowedBranches.length > 1;

  const [scope, setScope] = useState<"branch" | "all">(() =>
    isOwner ? "all" : "branch",
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ShipmentRow | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const metaState = useSync(
    () =>
      orgId
        ? fetchShipmentMeta(orgId, branchId)
        : Promise.resolve(EMPTY_SHIPMENT_META),
    [orgId, branchId],
  );
  const shipState = useSync(
    () =>
      orgId
        ? fetchAllShipmentsSummary(
            orgId,
            canSwitchBranch && scope === "all" ? undefined : branchId,
            allowedBranchIds,
          )
        : Promise.resolve([] as ShipmentRow[]),
    [orgId, branchId, scope, canSwitchBranch, allowedBranchIds],
  );

  const shipments = shipState.data ?? [];
  const loading = shipState.isLoading && shipments.length === 0;
  const meta = metaState.data ?? EMPTY_SHIPMENT_META;

  const stats = useMemo(() => {
    const pendingPacked = shipments.filter(
      (s) => s.status === "pending" || s.status === "packed",
    ).length;
    const inTransit = shipments.filter(
      (s) => s.status === "dispatched" || s.status === "in_transit",
    ).length;
    const delivered = shipments.filter((s) => s.status === "delivered").length;
    const codPending = shipments
      .filter((s) => s.status !== "delivered" && s.status !== "returned")
      .reduce((sum, s) => sum + s.codAmount, 0);

    const rev = [...shipments].reverse();
    return {
      total: shipments.length,
      pendingPacked,
      inTransit,
      delivered,
      codPending,
      countSpark: buildBuckets(rev.map(() => 1)),
      codSpark: buildBuckets(rev.map((s) => s.codAmount)),
    };
  }, [shipments]);

  const courierChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of shipments) {
      const name = s.courierName || "Unassigned";
      map.set(name, (map.get(name) ?? 0) + 1);
    }
    return SHIPMENT_COURIERS.map((c) => ({
      courier: c,
      count: map.get(c) ?? 0,
    }));
  }, [shipments]);

  const statusMix = useMemo(() => {
    const total = Math.max(1, shipments.length);
    return (Object.keys(SHIPMENT_STATUS_META) as ShipmentStatus[]).map((st) => {
      const count = shipments.filter((s) => s.status === st).length;
      return {
        status: st,
        label: SHIPMENT_STATUS_META[st].label,
        dot: SHIPMENT_STATUS_META[st].dot,
        bar: SHIPMENT_STATUS_META[st].bar,
        count,
        pct: Math.round((count / total) * 100),
      };
    });
  }, [shipments]);

  const queue = useMemo(
    () =>
      shipments
        .filter((s) => s.status !== "delivered" && s.status !== "returned")
        .slice(0, 8),
    [shipments],
  );

  const quickAdvance = async (row: ShipmentRow, nextStatus: ShipmentStatus) => {
    setBusyId(row.id);
    try {
      await updateShipment({
        shipment: row,
        status: nextStatus,
        userId: Number(user.id ?? 0),
      });
      toast.add({
        title: `${row.shipmentNumber} marked ${SHIPMENT_STATUS_META[nextStatus].label}`,
        type: "success",
      });
      shipState.reload();
    } catch (err: any) {
      toast.add({
        title: err?.message || "Failed to update shipment",
        type: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <SectionPageHeader
        title="Shipments Overview"
        description={`Courier dispatches & parcel tracking for ${scope === "branch" ? branchName : orgName}.`}
        actions={
          <div className="flex items-center gap-2">
            {canSwitchBranch && (
              <Select
                value={scope}
                onValueChange={(v) => v && setScope(v as "branch" | "all")}
              >
                <SelectTrigger className="h-9 w-36">
                  <SelectValue>
                    {scope === "branch" ? branchName : "All Branches"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="branch">{branchName}</SelectItem>
                  <SelectItem value="all">All Branches</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => navigate(`${baseHref}/list`)}
            >
              All Shipments
              <ArrowRight className="ml-1.5 size-3.5" />
            </Button>
            {canCreate && (
              <Button
                size="sm"
                className="h-9"
                onClick={() => {
                  Drawer.open(
                    "shipments:create",
                    { branchId },
                    {
                      onSuccess: () => {
                        shipState.reload();
                        metaState.reload();
                      },
                    },
                  );
                }}
              >
                <Plus className="mr-1.5 size-4" />
                New Shipment
              </Button>
            )}
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card className="relative overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Total Parcels</span>
                <PackageCheck className="size-4 text-sky-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">{stats.total}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                {stats.delivered} delivered
              </div>
            </CardContent>
            <CardSparkline values={stats.countSpark} color="var(--chart-1)" />
          </Card>

          <Card className="relative overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Ready to Dispatch</span>
                <Clock className="size-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">
                {stats.pendingPacked}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Pending & packed parcels
              </div>
            </CardContent>
            <CardSparkline values={stats.countSpark} color="var(--chart-4)" />
          </Card>

          <Card className="relative overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>In Transit</span>
                <Truck className="size-4 text-purple-500" />
              </div>
              <div className="mt-2 text-2xl font-bold">{stats.inTransit}</div>
              <div className="mt-1 text-xs text-muted-foreground">
                With courier riders
              </div>
            </CardContent>
            <CardSparkline values={stats.countSpark} color="var(--chart-3)" />
          </Card>

          <Card className="relative overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>COD Pending</span>
                <Wallet className="size-4 text-emerald-500" />
              </div>
              <div className="mt-2 text-xl font-bold">
                {formatMoney(stats.codPending, currency)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Awaiting courier settlement
              </div>
            </CardContent>
            <CardSparkline values={stats.codSpark} color="var(--chart-2)" />
          </Card>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Parcels by Courier</CardTitle>
            <CardDescription>
              Distribution across connected delivery partners
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={COURIER_CHART_CONFIG}
              className="h-64 w-full"
            >
              <BarChart data={courierChartData}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="courier"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  width={40}
                  allowDecimals={false}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="count"
                  fill="var(--color-count)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Delivery Status</CardTitle>
            <CardDescription>
              Breakdown of all {shipments.length} parcels
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5 pt-2">
            {statusMix.map((row) => (
              <div key={row.status} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium">
                    <span className={`size-2 rounded-full ${row.dot}`} />
                    {row.label}
                  </span>
                  <span className="text-muted-foreground">
                    {row.count} ({row.pct}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all ${row.bar}`}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base">Dispatch Queue</CardTitle>
            <CardDescription>
              Active parcels waiting for packing, pickup, or delivery
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`${baseHref}/list`)}
          >
            View All
            <ArrowRight className="ml-1 size-3.5" />
          </Button>
        </CardHeader>
        <CardContent>
          {queue.length === 0 ? (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Truck className="size-5" />
                </EmptyMedia>
                <EmptyTitle>No active parcels</EmptyTitle>
                <EmptyDescription>
                  Create a shipment linked to an order to start tracking courier
                  deliveries.
                </EmptyDescription>
              </EmptyHeader>
              {canCreate && (
                <EmptyContent>
                  <Button
                    size="sm"
                    onClick={() => {
                      Drawer.open(
                        "shipments:create",
                        { branchId },
                        {
                          onSuccess: () => {
                            shipState.reload();
                            metaState.reload();
                          },
                        },
                      );
                    }}
                  >
                    <Plus className="mr-1.5 size-4" />
                    New Shipment
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <div className="divide-y">
              {queue.map((s) => {
                const stMeta = SHIPMENT_STATUS_META[s.status];
                const nextStep: { status: ShipmentStatus; label: string } | null =
                  s.status === "pending"
                    ? { status: "packed", label: "Pack" }
                    : s.status === "packed"
                      ? { status: "dispatched", label: "Dispatch" }
                      : s.status === "dispatched" || s.status === "in_transit"
                        ? { status: "delivered", label: "Deliver" }
                        : null;
                return (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold">
                          {s.shipmentNumber}
                        </span>
                        {s.orderNumber && (
                          <span className="font-mono text-xs text-muted-foreground">
                            → {s.orderNumber}
                          </span>
                        )}
                        <Badge
                          variant="secondary"
                          className={`text-[11px] ${stMeta.tone}`}
                        >
                          {stMeta.label}
                        </Badge>
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {s.recipientName}
                        {s.city ? ` · ${s.city}` : ""}
                        {s.courierName ? ` · ${s.courierName}` : ""}
                        {s.trackingCode ? ` (${s.trackingCode})` : ""} ·{" "}
                        {formatDateTime(s.createdAt)}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {s.codAmount > 0 && (
                        <span className="mr-2 font-mono text-xs font-semibold">
                          COD {formatMoney(s.codAmount, currency)}
                        </span>
                      )}
                      {canManage && nextStep && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === s.id}
                          onClick={() => quickAdvance(s, nextStep.status)}
                        >
                          {nextStep.label}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          Drawer.open(
                            "shipments:view",
                            {
                              shipment: s,
                              branchId: s.branchId,
                              onDeleted: () => shipState.reload(),
                            },
                            {
                              onSuccess: () => {
                                shipState.reload();
                                metaState.reload();
                              },
                            },
                          );
                        }}
                      >
                        Manage
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
