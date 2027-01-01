import { extractRelationId } from "xanos";
import { BranchModel } from "xanos/db";
import { CustomerModel } from "@xanos/customers/db";
import { Finance } from "@xanos/finance/ledger";
import { OrderModel, type OrderStatus } from "@xanos/orders/db";
import { updateOrderStatus } from "@xanos/orders/data";
import { mapOrderRow } from "@xanos/orders/utils";
import { ShipmentModel, type ShipmentStatus } from "../db";
import {
  generateShipmentNumber,
  mapShipmentRow,
  unwrapMutationRow,
  type ShipmentOrderOption,
  type ShipmentRow,
} from "./shipmentUtils";

export type ShipmentMetaBundle = {
  branches: { id: number; name: string }[];
  orders: ShipmentOrderOption[];
};

export const EMPTY_SHIPMENT_META: ShipmentMetaBundle = {
  branches: [],
  orders: [],
};

export async function fetchShipmentMeta(
  orgId: number,
  branchId?: number,
): Promise<ShipmentMetaBundle> {
  if (!orgId) return EMPTY_SHIPMENT_META;

  const orderWhere: Record<string, any> = { organization: orgId };
  if (branchId) orderWhere.branch = branchId;

  const [branchesRaw, ordersRaw, customersRaw] = await Promise.all([
    BranchModel.find({
      where: { organization: orgId },
      order: { id: "asc" },
    }),
    OrderModel.find({
      where: orderWhere,
      order: { id: "desc" },
      limit: 120,
    }),
    CustomerModel.find({
      where: { organization: orgId },
      select: { id: true, address: true, city: true },
    }),
  ]);

  const custMap = new Map<number, { address: string | null; city: string | null }>();
  for (const c of customersRaw) {
    custMap.set(Number(c.id), {
      address: c.address ? String(c.address) : null,
      city: c.city ? String(c.city) : null,
    });
  }

  const orders: ShipmentOrderOption[] = ordersRaw
    .filter((o) => o.source !== "pos" && o.status !== "cancelled")
    .map((o) => {
      const custId = o.customer ? extractRelationId(o.customer) : 0;
      const cust = custId ? custMap.get(custId) : undefined;
      return {
        id: Number(o.id),
        orderNumber: String(o.orderNumber ?? ""),
        customerName: String(o.customerName ?? "Customer"),
        customerPhone: o.customerPhone ? String(o.customerPhone) : null,
        customerAddress: cust?.address ?? null,
        customerCity: cust?.city ?? null,
        shippingFee: Number(o.shippingFee ?? 0),
        dueAmount: Number(o.dueAmount ?? 0),
        source: String(o.source ?? "manual"),
        status: String(o.status ?? "pending"),
      };
    });

  return {
    branches: branchesRaw.map((b) => ({
      id: Number(b.id),
      name: String(b.name ?? "Branch"),
    })),
    orders,
  };
}

export async function fetchAllShipmentsSummary(
  orgId: number,
  branchId?: number,
  allowedBranchIds?: readonly number[],
): Promise<ShipmentRow[]> {
  if (!orgId) return [];
  const where: Record<string, any> = { organization: orgId };
  if (branchId) {
    if (allowedBranchIds && !allowedBranchIds.includes(branchId)) return [];
    where.branch = branchId;
  } else if (allowedBranchIds) {
    if (allowedBranchIds.length === 0) return [];
    where.branch = { in: [...allowedBranchIds] };
  }
  const rows = await ShipmentModel.find({
    where,
    order: { id: "desc" },
    limit: 500,
  });
  return rows.map(mapShipmentRow);
}

export type PaginatedShipmentsResult = {
  shipments: ShipmentRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_SHIPMENTS: PaginatedShipmentsResult = {
  shipments: [],
  total: 0,
  page: 1,
  pages: 1,
};

export type ShipmentSortField =
  | "id"
  | "shipmentNumber"
  | "recipientName"
  | "codAmount"
  | "status";

export async function fetchPaginatedShipments({
  orgId,
  branchId,
  allowedBranchIds,
  page,
  pageSize,
  statusTab,
  courierFilter,
  searchQuery,
  sortField = "id",
  sortDirection = "desc",
}: {
  orgId: number;
  branchId?: number;
  allowedBranchIds?: readonly number[];
  page: number;
  pageSize: number;
  statusTab: string;
  courierFilter: string;
  searchQuery: string;
  sortField?: ShipmentSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedShipmentsResult> {
  if (!orgId) return EMPTY_PAGINATED_SHIPMENTS;
  const where: Record<string, any> = { organization: orgId };
  if (branchId) {
    if (allowedBranchIds && !allowedBranchIds.includes(branchId)) {
      return EMPTY_PAGINATED_SHIPMENTS;
    }
    where.branch = branchId;
  } else if (allowedBranchIds) {
    if (allowedBranchIds.length === 0) return EMPTY_PAGINATED_SHIPMENTS;
    where.branch = { in: [...allowedBranchIds] };
  }
  if (statusTab !== "all") where.status = statusTab;
  if (courierFilter !== "all") where.courierName = courierFilter;

  const needle = searchQuery.trim();
  if (needle) {
    where.OR = [
      { shipmentNumber: { contains: needle } },
      { orderNumber: { contains: needle } },
      { recipientName: { contains: needle } },
      { recipientPhone: { contains: needle } },
      { trackingCode: { contains: needle } },
    ];
  }

  const paged = await ShipmentModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page,
    perpage: pageSize,
  });

  return {
    shipments: paged.results.map(mapShipmentRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}

async function syncLinkedOrderStatus(
  orgId: number,
  orderId: number,
  status: ShipmentStatus,
  codCollected = 0,
  userId = 0,
  previousStatus?: ShipmentStatus | null,
): Promise<void> {
  const nextOrderStatus: OrderStatus | null =
    status === "packed"
      ? "processing"
      : status === "dispatched" || status === "in_transit"
        ? "shipped"
        : status === "delivered"
          ? "delivered"
          : status === "returned"
            ? "returned"
            : null;
  if (!nextOrderStatus) return;

  const rawOrder = await OrderModel.findById(orderId);
  if (!rawOrder) return;
  const orderRow = mapOrderRow(rawOrder);
  const justDelivered = status === "delivered" && previousStatus !== "delivered";
  const nextPaid =
    justDelivered && codCollected > 0
      ? Math.min(
          orderRow.grandTotal,
          Number((orderRow.paidAmount + codCollected).toFixed(2)),
        )
      : undefined;

  if (
    orderRow.status === nextOrderStatus &&
    (nextPaid === undefined || Math.abs(nextPaid - orderRow.paidAmount) < 0.01)
  ) {
    return;
  }

  await updateOrderStatus({
    orgId,
    order: orderRow,
    nextStatus: nextOrderStatus,
    ...(nextPaid !== undefined ? { paidAmount: nextPaid } : {}),
    userId,
  });
}

async function syncShipmentFinance({
  orgId,
  branchId,
  shipmentId,
  shipmentNumber,
  courierName,
  orderId,
  status,
  codAmount,
  shippingFee,
  userId = 0,
}: {
  orgId: number;
  branchId: number;
  shipmentId: number;
  shipmentNumber: string;
  courierName?: string | null;
  orderId?: number | null;
  status: ShipmentStatus;
  codAmount: number;
  shippingFee: number;
  userId?: number;
}): Promise<void> {
  // 1. Standalone shipment COD income (linked orders sync COD via updateOrderStatus -> Finance.syncPaid)
  if (!orderId && codAmount > 0) {
    const targetCod = status === "delivered" ? codAmount : 0;
    if (status === "delivered" || status === "returned" || status === "cancelled") {
      await Finance.syncPaid({
        orgId,
        branchId,
        sourceApp: "shipments",
        sourceId: shipmentId,
        sourceRef: shipmentNumber,
        targetAmount: targetCod,
        paymentMethod: "cod",
        note:
          status === "delivered"
            ? `COD collected (${shipmentNumber})`
            : `COD reversal (${shipmentNumber})`,
        userId,
      }).catch(() => {});
    }
  }

  // 2. Courier / shipping fee expense when delivered (adjusted on fee changes, reversed on return/cancel)
  const feeNet = await Finance.getPaidTotal({
    orgId,
    sourceApp: "shipments_fee",
    sourceId: shipmentId,
  });
  if (status === "delivered") {
    const targetNet = -Math.max(0, Number(shippingFee.toFixed(2)));
    const delta = Number((targetNet - feeNet).toFixed(2));
    if (delta < -0.01) {
      await Finance.recordOut({
        orgId,
        branchId,
        sourceApp: "shipments_fee",
        sourceId: shipmentId,
        sourceRef: shipmentNumber,
        amount: Math.abs(delta),
        paymentMethod: "cash",
        note: `Courier fee (${courierName || "Courier"} · ${shipmentNumber})`,
        userId,
      }).catch(() => {});
    } else if (delta > 0.01) {
      await Finance.recordIn({
        orgId,
        branchId,
        sourceApp: "shipments_fee",
        sourceId: shipmentId,
        sourceRef: shipmentNumber,
        amount: delta,
        paymentMethod: "cash",
        note: `Courier fee adjustment (${courierName || "Courier"} · ${shipmentNumber})`,
        userId,
      }).catch(() => {});
    }
  } else if (
    (status === "returned" || status === "cancelled") &&
    feeNet < -0.01
  ) {
    await Finance.recordIn({
      orgId,
      branchId,
      sourceApp: "shipments_fee",
      sourceId: shipmentId,
      sourceRef: shipmentNumber,
      amount: Math.abs(feeNet),
      paymentMethod: "cash",
      note: `Courier fee reversal (${shipmentNumber})`,
      userId,
    }).catch(() => {});
  }
}

export async function createShipment({
  orgId,
  branchId,
  userId,
  orderId,
  orderNumber,
  recipientName,
  recipientPhone,
  address,
  city,
  courierName,
  trackingCode,
  shippingFee,
  codAmount,
  status,
  note,
}: {
  orgId: number;
  branchId: number;
  userId: number;
  orderId: number | null;
  orderNumber?: string | null;
  recipientName: string;
  recipientPhone?: string;
  address?: string;
  city?: string;
  courierName?: string | null;
  trackingCode?: string;
  shippingFee: number;
  codAmount: number;
  status: ShipmentStatus;
  note?: string;
}): Promise<ShipmentRow> {
  if (orderId) {
    const existingRows = (await ShipmentModel.find({
      where: { organization: orgId, order: orderId },
      select: { id: true, shipmentNumber: true, status: true },
      order: { id: "desc" },
    }).catch(() => [])) as Array<{
      id: number;
      shipmentNumber?: string;
      status?: string;
    }>;
    const activeExisting = (existingRows ?? []).find(
      (s) => s.status !== "cancelled",
    );
    if (activeExisting) {
      throw new Error(
        `Shipment ${activeExisting.shipmentNumber ?? ""} already exists for this order.`,
      );
    }
  }

  const now = new Date();
  const isDispatched =
    status === "dispatched" || status === "in_transit" || status === "delivered";

  const created = await ShipmentModel.create({
    data: {
      organization: orgId,
      branch: branchId,
      order: orderId || null,
      shipmentNumber: generateShipmentNumber(),
      orderNumber: orderNumber?.trim() || null,
      recipientName: recipientName.trim() || "Recipient",
      recipientPhone: recipientPhone?.trim() || null,
      address: address?.trim() || null,
      city: city?.trim() || null,
      courierName: courierName?.trim() || null,
      trackingCode: trackingCode?.trim() || null,
      shippingFee: Math.max(0, Number(shippingFee.toFixed(2))),
      codAmount: Math.max(0, Number(codAmount.toFixed(2))),
      status,
      shippedAt: isDispatched ? now : null,
      deliveredAt: status === "delivered" ? now : null,
      note: note?.trim() || null,
      createdBy: userId || null,
    },
  });

  const id = Number(unwrapMutationRow(created)?.id ?? 0);
  const fresh = id ? await ShipmentModel.findById(id) : null;
  const mappedCreated = mapShipmentRow(fresh ?? created);

  // Sync status, COD payment, inventory stock & customer ledger to linked Order
  if (mappedCreated.orderId) {
    await syncLinkedOrderStatus(
      orgId,
      mappedCreated.orderId,
      mappedCreated.status,
      mappedCreated.codAmount,
      userId,
      null,
    );
  }

  if (mappedCreated.id && mappedCreated.status === "delivered") {
    await syncShipmentFinance({
      orgId,
      branchId,
      shipmentId: mappedCreated.id,
      shipmentNumber: mappedCreated.shipmentNumber,
      courierName: mappedCreated.courierName,
      orderId: mappedCreated.orderId,
      status: mappedCreated.status,
      codAmount: mappedCreated.codAmount,
      shippingFee: mappedCreated.shippingFee,
      userId,
    });
  }

  return mappedCreated;
}

export async function updateShipment({
  shipment,
  status,
  courierName,
  trackingCode,
  shippingFee,
  codAmount,
  note,
  userId = 0,
}: {
  shipment: ShipmentRow;
  status: ShipmentStatus;
  courierName?: string | null;
  trackingCode?: string | null;
  shippingFee?: number;
  codAmount?: number;
  note?: string | null;
  userId?: number;
}): Promise<ShipmentRow> {
  if (status !== shipment.status) {
    if (shipment.status === "returned") {
      throw new Error(
        `Shipment ${shipment.shipmentNumber} is returned and its status cannot be changed.`,
      );
    }
    if (shipment.status === "delivered" && status !== "returned") {
      throw new Error(
        `Delivered shipment ${shipment.shipmentNumber} can only be marked as returned.`,
      );
    }
  }

  const now = new Date();
  const patch: Record<string, any> = {
    status,
    courierName: courierName !== undefined ? courierName || null : shipment.courierName,
    trackingCode:
      trackingCode !== undefined ? trackingCode || null : shipment.trackingCode,
    shippingFee:
      shippingFee !== undefined
        ? Math.max(0, Number(shippingFee.toFixed(2)))
        : shipment.shippingFee,
    codAmount:
      codAmount !== undefined
        ? Math.max(0, Number(codAmount.toFixed(2)))
        : shipment.codAmount,
    note: note !== undefined ? note || null : shipment.note,
  };

  if (
    !shipment.shippedAt &&
    (status === "dispatched" || status === "in_transit" || status === "delivered")
  ) {
    patch.shippedAt = now;
  }
  if (!shipment.deliveredAt && status === "delivered") {
    patch.deliveredAt = now;
  }

  await ShipmentModel.update({
    where: { id: shipment.id },
    data: patch,
  });

  const resolvedCod =
    patch.codAmount !== undefined ? Number(patch.codAmount) : shipment.codAmount;
  const resolvedFee =
    patch.shippingFee !== undefined
      ? Number(patch.shippingFee)
      : shipment.shippingFee;
  const resolvedCourier =
    patch.courierName !== undefined
      ? patch.courierName
      : shipment.courierName;

  // Sync status, COD payment, inventory stock & customer ledger to linked Order
  if (shipment.orderId) {
    await syncLinkedOrderStatus(
      shipment.organizationId,
      shipment.orderId,
      status,
      resolvedCod,
      userId,
      shipment.status,
    );
  }

  await syncShipmentFinance({
    orgId: shipment.organizationId,
    branchId: shipment.branchId,
    shipmentId: shipment.id,
    shipmentNumber: shipment.shipmentNumber,
    courierName: resolvedCourier,
    orderId: shipment.orderId,
    status,
    codAmount: resolvedCod,
    shippingFee: resolvedFee,
    userId,
  });

  const fresh = await ShipmentModel.findById(shipment.id);
  return mapShipmentRow(fresh ?? { ...shipment, ...patch });
}

export async function deleteShipment(
  shipmentId: number,
  userId = 0,
): Promise<void> {
  const raw = await ShipmentModel.findById(shipmentId).catch(() => null);
  if (raw) {
    const row = mapShipmentRow(raw);
    await syncShipmentFinance({
      orgId: row.organizationId,
      branchId: row.branchId,
      shipmentId: row.id,
      shipmentNumber: row.shipmentNumber,
      courierName: row.courierName,
      orderId: row.orderId,
      status: "cancelled",
      codAmount: row.codAmount,
      shippingFee: row.shippingFee,
      userId,
    }).catch(() => {});
  }
  await ShipmentModel.delete({ where: { id: shipmentId } });
}
