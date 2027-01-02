import { Notification, extractRelationId, getNamespaceSettings } from "xanos";
import { BranchModel } from "xanos/db";
import { CustomerLedgerModel, CustomerModel } from "@xanos/customers/db";
import { Finance } from "@xanos/finance/ledger";
import {
  InventoryMovementModel,
  InventoryStockModel,
} from "@xanos/inventory/db";
import { WarrantyModel } from "@xanos/warranty/db";
import { ShipmentModel } from "@xanos/shipments/db";
import { computeWarrantyExpiry, getTodayYmd } from "@xanos/warranty/utils";
import {
  ProductCategoryModel,
  ProductModel,
  ProductUnitModel,
  ProductVariantModel,
} from "@xanos/products/db";
import {
  OrderItemModel,
  OrderItemSerialModel,
  OrderModel,
  type OrderPaymentMethod,
  type OrderSource,
  type OrderStatus,
} from "../db";
import {
  computePaymentStatus,
  generateOrderNumber,
  mapOrderItemRow,
  mapOrderRow,
  unwrapMutationRow,
  type OrderCatalogItem,
  type OrderCustomerOption,
  type OrderItemRow,
  type OrderRow,
} from "./orderUtils";
import {
  checkDuplicateOrder,
  checkOrderRateLimit,
  type DuplicateOrderCheckResult,
} from "./orderSettings";

export type OrderMetaBundle = {
  branches: { id: number; name: string }[];
  items: OrderCatalogItem[];
  customers: OrderCustomerOption[];
};

export const EMPTY_ORDER_META: OrderMetaBundle = {
  branches: [],
  items: [],
  customers: [],
};

export async function fetchOrderMeta(
  orgId: number,
  branchId?: number,
): Promise<OrderMetaBundle> {
  if (!orgId) return EMPTY_ORDER_META;

  const [branchesRaw, productsRaw, variantsRaw, catsRaw, unitsRaw, stocksRaw, customersRaw] =
    await Promise.all([
      BranchModel.find({
        where: { organization: orgId },
        select: { id: true, name: true },
        order: { id: "asc" },
      }),
      ProductModel.find({
        where: { organization: orgId, status: "active" },
        select: {
          id: true,
          name: true,
          hasVariants: true,
          trackInventory: true,
          productType: true,
          category: true,
          unit: true,
          taxRate: true,
        },
        order: { name: "asc" },
      }),
      ProductVariantModel.find({
        where: { organization: orgId, status: "active" },
        select: {
          id: true,
          product: true,
          title: true,
          sku: true,
          barcode: true,
          sellingPrice: true,
          costPrice: true,
          sortOrder: true,
        },
        order: { sortOrder: "asc", id: "asc" },
      }),
      ProductCategoryModel.find({
        where: { organization: orgId },
        select: { id: true, name: true },
      }),
      ProductUnitModel.find({
        where: { organization: orgId },
        select: { id: true, shortName: true },
      }),
      InventoryStockModel.find({
        where: branchId
          ? { organization: orgId, branch: branchId }
          : { organization: orgId },
        select: { variant: true, quantity: true, reserved: true },
      }),
      CustomerModel.find({
        where: { organization: orgId },
        select: {
          id: true,
          name: true,
          phone: true,
          address: true,
          city: true,
          customerType: true,
          dueBalance: true,
          creditLimit: true,
        },
        order: { name: "asc" },
      }),
    ]);

  const catMap = new Map<number, string>();
  for (const c of catsRaw) catMap.set(Number(c.id), String(c.name ?? ""));

  const unitMap = new Map<number, string>();
  for (const u of unitsRaw) unitMap.set(Number(u.id), String(u.shortName ?? "pcs"));

  const stockMap = new Map<number, number>();
  for (const s of stocksRaw) {
    const vId = extractRelationId(s.variant);
    if (!vId) continue;
    const avail = Math.max(0, Number(s.quantity ?? 0) - Number(s.reserved ?? 0));
    stockMap.set(vId, Number(((stockMap.get(vId) ?? 0) + avail).toFixed(3)));
  }

  const prodMap = new Map<
    number,
    {
      name: string;
      hasVariants: boolean;
      trackInventory: boolean;
      categoryName: string | null;
      unitShortName: string;
      taxRate: number;
    }
  >();
  for (const p of productsRaw) {
    const cId = p.category ? extractRelationId(p.category) : 0;
    const uId = p.unit ? extractRelationId(p.unit) : 0;
    prodMap.set(Number(p.id), {
      name: String(p.name ?? ""),
      hasVariants: Boolean(p.hasVariants),
      trackInventory:
        p.trackInventory === undefined
          ? p.productType !== "service"
          : Boolean(p.trackInventory) && p.productType !== "service",
      categoryName: cId ? (catMap.get(cId) ?? null) : null,
      unitShortName: uId ? (unitMap.get(uId) ?? "pcs") : "pcs",
      taxRate: Number(p.taxRate ?? 0),
    });
  }

  const items: OrderCatalogItem[] = [];
  for (const v of variantsRaw) {
    const pId = extractRelationId(v.product);
    const prod = prodMap.get(pId);
    if (!prod) continue;
    items.push({
      productId: pId,
      variantId: Number(v.id),
      productName: prod.name,
      variantTitle: String(v.title ?? "Default"),
      hasVariants: prod.hasVariants,
      trackInventory: prod.trackInventory,
      categoryName: prod.categoryName,
      unitShortName: prod.unitShortName,
      sku: v.sku ? String(v.sku) : null,
      barcode: v.barcode ? String(v.barcode) : null,
      sellingPrice: Number(v.sellingPrice ?? 0),
      costPrice: Number(v.costPrice ?? 0),
      taxRate: prod.taxRate,
      availableStock: stockMap.get(Number(v.id)) ?? 0,
    });
  }

  return {
    branches: branchesRaw.map((b) => ({
      id: Number(b.id),
      name: String(b.name ?? "Branch"),
    })),
    items,
    customers: customersRaw.map((c) => ({
      id: Number(c.id),
      name: String(c.name ?? ""),
      phone: c.phone ? String(c.phone) : null,
      address: c.address ? String(c.address) : null,
      city: c.city ? String(c.city) : null,
      customerType:
        c.customerType === "wholesale" || c.customerType === "vip"
          ? c.customerType
          : "retail",
      dueBalance: Number(c.dueBalance ?? 0),
      creditLimit: Number(c.creditLimit ?? 0),
    })),
  };
}

export async function fetchOrdersInRange({
  orgId,
  branchId,
  allowedBranchIds,
  from,
  to,
}: {
  orgId: number;
  branchId?: number;
  allowedBranchIds?: readonly number[];
  from?: string;
  to?: string;
}): Promise<OrderRow[]> {
  if (!orgId) return [];
  const andClauses: Record<string, any>[] = [{ organization: orgId }];

  if (branchId) {
    if (allowedBranchIds && !allowedBranchIds.includes(branchId)) return [];
    andClauses.push({ branch: branchId });
  } else if (allowedBranchIds) {
    if (allowedBranchIds.length === 0) return [];
    andClauses.push({ branch: { in: [...allowedBranchIds] } });
  }

  if (from) {
    andClauses.push({
      createdAt: { gte: new Date(`${from}T00:00:00.000`) },
    });
  }
  if (to) {
    andClauses.push({
      createdAt: { lte: new Date(`${to}T23:59:59.999`) },
    });
  }

  const where = andClauses.length === 1 ? andClauses[0]! : { AND: andClauses };
  const rows = await OrderModel.find({
    where,
    order: { id: "desc" },
  });
  return rows.map(mapOrderRow);
}

export async function fetchAllOrdersSummary(
  orgId: number,
  branchId?: number,
  allowedBranchIds?: readonly number[],
): Promise<OrderRow[]> {
  return fetchOrdersInRange({ orgId, branchId, allowedBranchIds });
}

export type PaginatedOrdersResult = {
  orders: OrderRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_ORDERS: PaginatedOrdersResult = {
  orders: [],
  total: 0,
  page: 1,
  pages: 1,
};

export type OrderSortField = "id" | "orderNumber" | "customerName" | "grandTotal" | "status";

export async function fetchPaginatedOrders({
  orgId,
  branchId,
  allowedBranchIds,
  page,
  pageSize,
  statusTab,
  sourceFilter,
  searchQuery,
  from,
  to,
  sortField = "id",
  sortDirection = "desc",
}: {
  orgId: number;
  branchId?: number;
  allowedBranchIds?: readonly number[];
  page: number;
  pageSize: number;
  statusTab: string;
  sourceFilter: string;
  searchQuery: string;
  from?: string;
  to?: string;
  sortField?: OrderSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedOrdersResult> {
  if (!orgId) return EMPTY_PAGINATED_ORDERS;
  const andClauses: Record<string, any>[] = [{ organization: orgId }];
  if (branchId) {
    if (allowedBranchIds && !allowedBranchIds.includes(branchId)) {
      return EMPTY_PAGINATED_ORDERS;
    }
    andClauses.push({ branch: branchId });
  } else if (allowedBranchIds) {
    if (allowedBranchIds.length === 0) return EMPTY_PAGINATED_ORDERS;
    andClauses.push({ branch: { in: [...allowedBranchIds] } });
  }
  if (statusTab !== "all") andClauses.push({ status: statusTab });
  if (sourceFilter !== "all") andClauses.push({ source: sourceFilter });
  if (from) {
    andClauses.push({ createdAt: { gte: new Date(`${from}T00:00:00.000`) } });
  }
  if (to) {
    andClauses.push({ createdAt: { lte: new Date(`${to}T23:59:59.999`) } });
  }
  const needle = searchQuery.trim();
  if (needle) {
    andClauses.push({
      OR: [
        { orderNumber: { contains: needle } },
        { customerName: { contains: needle } },
        { customerPhone: { contains: needle } },
      ],
    });
  }
  const where = andClauses.length === 1 ? andClauses[0]! : { AND: andClauses };
  const paged = await OrderModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page,
    perpage: pageSize,
  });
  return {
    orders: paged.results.map(mapOrderRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}

export async function fetchOrdersTotalCount({
  orgId,
  branchId,
  allowedBranchIds,
  sourceFilter,
  searchQuery,
  from,
  to,
}: {
  orgId: number;
  branchId?: number;
  allowedBranchIds?: readonly number[];
  sourceFilter: string;
  searchQuery: string;
  from?: string;
  to?: string;
}): Promise<number> {
  if (!orgId) return 0;
  const andClauses: Record<string, any>[] = [{ organization: orgId }];
  if (branchId) {
    if (allowedBranchIds && !allowedBranchIds.includes(branchId)) return 0;
    andClauses.push({ branch: branchId });
  } else if (allowedBranchIds) {
    if (allowedBranchIds.length === 0) return 0;
    andClauses.push({ branch: { in: [...allowedBranchIds] } });
  }
  if (sourceFilter !== "all") andClauses.push({ source: sourceFilter });
  if (from) {
    andClauses.push({ createdAt: { gte: new Date(`${from}T00:00:00.000`) } });
  }
  if (to) {
    andClauses.push({ createdAt: { lte: new Date(`${to}T23:59:59.999`) } });
  }
  const needle = searchQuery.trim();
  if (needle) {
    andClauses.push({
      OR: [
        { orderNumber: { contains: needle } },
        { customerName: { contains: needle } },
        { customerPhone: { contains: needle } },
      ],
    });
  }
  const where = andClauses.length === 1 ? andClauses[0]! : { AND: andClauses };
  const paged = await OrderModel.paginate({
    where,
    select: { id: true },
    page: 1,
    perpage: 1,
  });
  return paged.total;
}

export async function fetchOrderItems(
  orgId: number,
  orderId: number,
): Promise<OrderItemRow[]> {
  if (!orgId || !orderId) return [];
  const rows = await OrderItemModel.find({
    where: { organization: orgId, order: orderId },
    order: { id: "asc" },
  });
  const items = rows.map(mapOrderItemRow);
  const itemIds = items.map((it) => it.id).filter((id) => id > 0);
  if (itemIds.length > 0) {
    const serialRows = (await OrderItemSerialModel.find({
      where: { organization: orgId, orderItem: { in: itemIds } },
      order: { id: "asc" },
    }).catch(() => [])) as any[];
    const serialMap = new Map<number, string[]>();
    for (const s of serialRows ?? []) {
      const iId = extractRelationId(s.orderItem);
      const val = String(s.serialNumber ?? "").trim();
      if (!iId || !val) continue;
      const list = serialMap.get(iId) ?? [];
      list.push(val);
      serialMap.set(iId, list);
    }
    for (const it of items) {
      it.serialNumbers = serialMap.get(it.id) ?? [];
    }
  }
  return items;
}

async function applyStockReserve(
  orgId: number,
  branchId: number,
  items: readonly { productId: number | null; variantId: number | null; quantity: number }[],
  deltaSign: 1 | -1,
) {
  for (const it of items) {
    if (!it.variantId) continue;
    const stock = await InventoryStockModel.findOne({
      where: { organization: orgId, branch: branchId, variant: it.variantId },
    });
    if (!stock) continue;
    const nextReserved = Math.max(
      0,
      Number((Number(stock.reserved ?? 0) + deltaSign * it.quantity).toFixed(3)),
    );
    await InventoryStockModel.update({
      where: { id: Number(stock.id) },
      data: { reserved: nextReserved },
    });
  }
}

async function applyStockDeduct(
  orgId: number,
  branchId: number,
  orderId: number,
  orderNumber: string,
  items: readonly {
    productId: number | null;
    variantId: number | null;
    quantity: number;
    unitCost: number;
  }[],
  releaseReserved: boolean,
  userId: number,
) {
  for (const it of items) {
    if (!it.productId || !it.variantId) continue;
    const stock = await InventoryStockModel.findOne({
      where: { organization: orgId, branch: branchId, variant: it.variantId },
    });
    const before = stock ? Number(stock.quantity ?? 0) : 0;
    const after = Math.max(0, Number((before - it.quantity).toFixed(3)));
    const change = Number((after - before).toFixed(3));
    if (stock) {
      const nextReserved = releaseReserved
        ? Math.max(0, Number((Number(stock.reserved ?? 0) - it.quantity).toFixed(3)))
        : Number(stock.reserved ?? 0);
      await InventoryStockModel.update({
        where: { id: Number(stock.id) },
        data: { quantity: after, reserved: nextReserved },
      });
    } else {
      await InventoryStockModel.create({
        data: {
          organization: orgId,
          branch: branchId,
          product: it.productId,
          variant: it.variantId,
          quantity: 0,
          reserved: 0,
          reorderPoint: 5,
          binLocation: null,
        },
      });
    }
    if (change !== 0) {
      await InventoryMovementModel.create({
        data: {
          organization: orgId,
          branch: branchId,
          product: it.productId,
          variant: it.variantId,
          type: "sale",
          quantityChange: change,
          quantityBefore: before,
          quantityAfter: after,
          unitCost: it.unitCost,
          reason: `Order ${orderNumber}`,
          referenceType: "order",
          referenceId: orderId,
          createdBy: userId || null,
        },
      });
    }
  }
}

async function applyStockRestore(
  orgId: number,
  branchId: number,
  orderId: number,
  orderNumber: string,
  items: readonly {
    productId: number | null;
    variantId: number | null;
    quantity: number;
    unitCost: number;
  }[],
  userId: number,
) {
  for (const it of items) {
    if (!it.productId || !it.variantId) continue;
    const stock = await InventoryStockModel.findOne({
      where: { organization: orgId, branch: branchId, variant: it.variantId },
    });
    if (!stock) continue;
    const before = Number(stock.quantity ?? 0);
    const after = Number((before + it.quantity).toFixed(3));
    await InventoryStockModel.update({
      where: { id: Number(stock.id) },
      data: { quantity: after },
    });
    await InventoryMovementModel.create({
      data: {
        organization: orgId,
        branch: branchId,
        product: it.productId,
        variant: it.variantId,
        type: "return",
        quantityChange: it.quantity,
        quantityBefore: before,
        quantityAfter: after,
        unitCost: it.unitCost,
        reason: `Order Return ${orderNumber}`,
        referenceType: "order",
        referenceId: orderId,
        createdBy: userId || null,
      },
    });
  }
}

export type CreateOrderLineInput = {
  item: OrderCatalogItem;
  quantity: number;
  unitPrice: number;
  serialNumbers?: string[];
  itemDiscount?: number;
  itemNote?: string;
};

async function maybeAutoCreateShipment(
  orgId: number,
  mappedOrder: OrderRow,
  userId: number,
): Promise<void> {
  try {
    const shipCfg = await getNamespaceSettings(orgId, "shipments", {
      autoCreateOnOrderConfirm: false,
      defaultCourier: "",
      defaultDispatchNote: "",
    });
    if (!shipCfg.autoCreateOnOrderConfirm) return;
    const existing = (await ShipmentModel.find({
      where: { organization: orgId, order: mappedOrder.id },
      select: { id: true, status: true },
    })) as Array<{ id: number; status?: string }>;
    if ((existing ?? []).some((s) => s.status !== "cancelled")) return;
    const cust = mappedOrder.customerId
      ? ((await CustomerModel.findById(mappedOrder.customerId).catch(
          () => null,
        )) as { address?: string | null; city?: string | null } | null)
      : null;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const shipNo = `SHP-${String(now.getFullYear()).slice(-2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`;
    await ShipmentModel.create({
      data: {
        organization: orgId,
        branch: mappedOrder.branchId,
        order: mappedOrder.id,
        shipmentNumber: shipNo,
        orderNumber: mappedOrder.orderNumber,
        recipientName: mappedOrder.customerName || "Recipient",
        recipientPhone: mappedOrder.customerPhone || null,
        address: cust?.address || null,
        city: cust?.city || null,
        courierName: shipCfg.defaultCourier || null,
        shippingFee: mappedOrder.shippingFee || 0,
        codAmount: mappedOrder.dueAmount || 0,
        status: "pending",
        note: shipCfg.defaultDispatchNote || null,
        createdBy: userId || null,
      },
    });
  } catch {
    // Non-blocking if shipments app is not installed
  }
}

export async function createOrder({
  orgId,
  branchId,
  userId,
  customerId,
  customerName,
  customerPhone,
  source,
  status,
  paymentMethod,
  financeAccountId,
  paidAmount,
  discountAmount,
  shippingFee,
  note,
  lines,
  onDuplicate,
}: {
  orgId: number;
  branchId: number;
  userId: number;
  customerId: number | null;
  customerName: string;
  customerPhone?: string;
  source: OrderSource;
  status: OrderStatus;
  paymentMethod: OrderPaymentMethod;
  financeAccountId?: number | null;
  paidAmount: number;
  discountAmount: number;
  shippingFee: number;
  note?: string;
  lines: readonly CreateOrderLineInput[];
  onDuplicate?: (match: DuplicateOrderCheckResult) => void;
}): Promise<OrderRow> {
  if (lines.length === 0) {
    throw new Error("Add at least one item to create an order.");
  }

  const orderNumber = generateOrderNumber();
  const subtotal = Number(
    lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0).toFixed(2),
  );
  const safeDiscount = Math.max(0, Math.min(subtotal, Number(discountAmount.toFixed(2))));
  const safeShipping = Math.max(0, Number(shippingFee.toFixed(2)));
  const taxAmount = Number(
    lines
      .reduce(
        (sum, l) => sum + ((l.unitPrice * l.quantity) * (l.item.taxRate || 0)) / 100,
        0,
      )
      .toFixed(2),
  );
  const grandTotal = Math.max(
    0,
    Number((subtotal - safeDiscount + safeShipping + taxAmount).toFixed(2)),
  );
  const safePaid = Math.max(0, Math.min(grandTotal, Number(paidAmount.toFixed(2))));
  const dueAmount = Math.max(0, Number((grandTotal - safePaid).toFixed(2)));
  const paymentStatus = computePaymentStatus(grandTotal, safePaid);
  const itemsCount = Math.max(
    1,
    Math.round(lines.reduce((sum, l) => sum + l.quantity, 0)),
  );

  const rateCheck = await checkOrderRateLimit({
    orgId,
    customerId: customerId || null,
    customerPhone: customerPhone?.trim() || null,
  });
  if (rateCheck.isLimited) {
    throw new Error(
      `Order rate limit reached: maximum ${rateCheck.maxOrders} order(s) allowed per customer every ${rateCheck.windowMinutes} minute(s).`,
    );
  }

  const dupCheck = await checkDuplicateOrder({
    orgId,
    customerId: customerId || null,
    customerPhone: customerPhone?.trim() || null,
    productNames: lines.map((l) => l.item.productName),
  });
  if (dupCheck.isDuplicate) {
    if (dupCheck.action === "block") {
      throw new Error(
        `Duplicate order blocked: matches ${dupCheck.matchedOrderNumber ?? "a recent order"} within ${dupCheck.windowMinutes} minute(s).`,
      );
    }
    onDuplicate?.(dupCheck);
  }

  const invCfg = await getNamespaceSettings(orgId, "inventory", {
    autoReserveOnOrder: true,
  }).catch(() => ({ autoReserveOnOrder: true }));
  const shouldReserve =
    Boolean(invCfg.autoReserveOnOrder) && status === "confirmed";
  const shouldDeduct = status === "shipped" || status === "delivered";

  const created = await OrderModel.create({
    data: {
      organization: orgId,
      branch: branchId,
      customer: customerId || null,
      orderNumber,
      source,
      customerName: customerName.trim() || "Walk-in Customer",
      customerPhone: customerPhone?.trim() || null,
      subtotal,
      discountAmount: safeDiscount,
      shippingFee: safeShipping,
      taxAmount,
      grandTotal,
      paidAmount: safePaid,
      dueAmount,
      paymentStatus,
      paymentMethod,
      status,
      stockReserved: shouldReserve,
      stockDeducted: shouldDeduct,
      itemsCount,
      note: note?.trim() || null,
      createdBy: userId || null,
    },
  });

  const orderId = Number(unwrapMutationRow(created)?.id ?? 0);
  if (!orderId) {
    throw new Error("Failed to save order.");
  }

  const itemRefs: {
    productId: number | null;
    variantId: number | null;
    quantity: number;
    unitCost: number;
  }[] = [];

  const lineProductIds = Array.from(
    new Set(lines.map((l) => l.item.productId).filter((id) => id > 0)),
  );
  const productWarrantyMap = new Map<number, any>();
  if (lineProductIds.length > 0) {
    const wRows = (await WarrantyModel.find({
      where: {
        organization: orgId,
        entityType: "product",
        entityId: { in: lineProductIds },
      },
    }).catch(() => [])) as any[];
    for (const w of wRows ?? []) {
      productWarrantyMap.set(Number(w.entityId), w);
    }
  }
  const todayYmd = getTodayYmd();

  for (const l of lines) {
    const lineTotal = Number((l.unitPrice * l.quantity).toFixed(2));
    const createdItem = await OrderItemModel.create({
      data: {
        organization: orgId,
        order: orderId,
        product: l.item.productId,
        variant: l.item.variantId,
        productName: l.item.productName,
        variantTitle: l.item.hasVariants ? l.item.variantTitle : "Default",
        sku: l.item.sku,
        unitShortName: l.item.unitShortName,
        quantity: Number(l.quantity.toFixed(3)),
        unitPrice: Number(l.unitPrice.toFixed(2)),
        discountAmount: Number(Math.max(0, l.itemDiscount ?? 0).toFixed(2)),
        unitCost: Number(l.item.costPrice.toFixed(2)),
        taxRate: Number(l.item.taxRate.toFixed(2)),
        note: l.itemNote?.trim() || null,
        lineTotal,
      },
    });
    const createdItemId = Number(unwrapMutationRow(createdItem)?.id ?? 0);
    if (createdItemId > 0 && Array.isArray(l.serialNumbers)) {
      for (const sn of l.serialNumbers) {
        const cleanSn = sn.trim();
        if (!cleanSn) continue;
        await OrderItemSerialModel.create({
          data: {
            organization: orgId,
            order: orderId,
            orderItem: createdItemId,
            serialNumber: cleanSn,
          },
        }).catch(() => {});
      }
    }
    const prodW = productWarrantyMap.get(l.item.productId);
    if (createdItemId > 0 && prodW && Number(prodW.durationValue) > 0) {
      await WarrantyModel.create({
        data: {
          organization: orgId,
          sourceApp: "orders",
          entityType: "order_item",
          entityId: createdItemId,
          durationValue: Number(prodW.durationValue),
          durationUnit: prodW.durationUnit,
          warrantyType: prodW.warrantyType,
          startsAt: todayYmd,
          expiresAt: computeWarrantyExpiry(
            todayYmd,
            Number(prodW.durationValue),
            prodW.durationUnit,
          ),
        },
      }).catch(() => {});
    }
    if (l.item.trackInventory) {
      itemRefs.push({
        productId: l.item.productId,
        variantId: l.item.variantId,
        quantity: l.quantity,
        unitCost: l.item.costPrice,
      });
    }
  }

  if (shouldReserve && itemRefs.length > 0) {
    await applyStockReserve(orgId, branchId, itemRefs, 1);
  } else if (shouldDeduct && itemRefs.length > 0) {
    await applyStockDeduct(
      orgId,
      branchId,
      orderId,
      orderNumber,
      itemRefs,
      false,
      userId,
    );
  }

  if (customerId) {
    const cust = await CustomerModel.findById(customerId);
    if (cust) {
      const prevDue = Number(cust.dueBalance ?? 0);
      const nextDue =
        shouldDeduct && dueAmount > 0
          ? Number((prevDue + dueAmount).toFixed(2))
          : prevDue;
      await CustomerModel.update({
        where: { id: customerId },
        data: {
          dueBalance: nextDue,
          totalSpent: Number((Number(cust.totalSpent ?? 0) + (shouldDeduct ? grandTotal : 0)).toFixed(2)),
          ordersCount: Number(cust.ordersCount ?? 0) + 1,
          lastOrderAt: new Date(),
        },
      });
      if (shouldDeduct && dueAmount > 0) {
        await CustomerLedgerModel.create({
          data: {
            organization: orgId,
            branch: branchId,
            customer: customerId,
            type: "sale_due",
            amount: dueAmount,
            dueBefore: prevDue,
            dueAfter: nextDue,
            pointsBefore: Number(cust.loyaltyPoints ?? 0),
            pointsAfter: Number(cust.loyaltyPoints ?? 0),
            paymentMethod: "adjustment",
            referenceType: "order",
            referenceId: orderId,
            referenceCode: orderNumber,
            note: `Order due balance`,
            createdBy: userId || null,
          },
        });
      }
    }
  }

  const fresh = await OrderModel.findById(orderId);
  const mappedOrder = mapOrderRow(fresh ?? created);

  if (safePaid > 0) {
    await Finance.syncPaid({
      orgId,
      branchId,
      sourceApp: "orders",
      sourceId: mappedOrder.id,
      sourceRef: mappedOrder.orderNumber,
      targetAmount: safePaid,
      accountId: financeAccountId ?? null,
      paymentMethod: mappedOrder.paymentMethod,
      note: `Order payment (${mappedOrder.orderNumber})`,
      userId,
    }).catch(() => {});
  }

  void Notification.send({
    orgId,
    branchId,
    type: "order.created",
    title: `New Order ${mappedOrder.orderNumber}`,
    message: `${mappedOrder.customerName} placed an order of ${mappedOrder.grandTotal.toLocaleString()}.`,
    permission: "orders:view",
    metadata: {
      orderId: mappedOrder.id,
      orderNumber: mappedOrder.orderNumber,
      status: mappedOrder.status,
    },
  }).catch(() => {});

  if (mappedOrder.status === "confirmed") {
    await maybeAutoCreateShipment(orgId, mappedOrder, userId);
  }

  return mappedOrder;
}

export async function updateOrderStatus({
  orgId,
  order,
  nextStatus,
  paidAmount,
  financeAccountId,
  note,
  userId,
}: {
  orgId: number;
  order: OrderRow;
  nextStatus: OrderStatus;
  paidAmount?: number;
  financeAccountId?: number | null;
  note?: string | null;
  userId: number;
}): Promise<OrderRow> {
  if (
    nextStatus !== order.status &&
    (order.status === "cancelled" || order.status === "returned")
  ) {
    throw new Error(
      `Order ${order.orderNumber} is ${order.status} and its status cannot be changed.`,
    );
  }

  const items = await fetchOrderItems(orgId, order.id);
  let stockReserved = order.stockReserved;
  let stockDeducted = order.stockDeducted;

  if (nextStatus === "confirmed") {
    if (!stockReserved && !stockDeducted) {
      const invCfg = await getNamespaceSettings(orgId, "inventory", {
        autoReserveOnOrder: true,
      }).catch(() => ({ autoReserveOnOrder: true }));
      if (invCfg.autoReserveOnOrder) {
        await applyStockReserve(orgId, order.branchId, items, 1);
        stockReserved = true;
      }
    }
  } else if (nextStatus === "shipped" || nextStatus === "delivered") {
    if (!stockDeducted) {
      await applyStockDeduct(
        orgId,
        order.branchId,
        order.id,
        order.orderNumber,
        items,
        stockReserved,
        userId,
      );
      stockReserved = false;
      stockDeducted = true;
    }
  } else if (nextStatus === "cancelled" || nextStatus === "returned") {
    if (stockReserved && !stockDeducted) {
      await applyStockReserve(orgId, order.branchId, items, -1);
      stockReserved = false;
    } else if (stockDeducted) {
      await applyStockRestore(
        orgId,
        order.branchId,
        order.id,
        order.orderNumber,
        items,
        userId,
      );
      stockDeducted = false;
    }
  }

  const nextPaid =
    paidAmount !== undefined
      ? Math.max(0, Math.min(order.grandTotal, Number(paidAmount.toFixed(2))))
      : order.paidAmount;
  const nextDue = Math.max(0, Number((order.grandTotal - nextPaid).toFixed(2)));
  const nextPaymentStatus =
    nextStatus === "returned"
      ? "refunded"
      : computePaymentStatus(order.grandTotal, nextPaid);

  await OrderModel.update({
    where: { id: order.id },
    data: {
      status: nextStatus,
      stockReserved,
      stockDeducted,
      paidAmount: nextPaid,
      dueAmount: nextDue,
      paymentStatus: nextPaymentStatus,
      note: note !== undefined ? note || null : order.note,
    },
  });

  // Update customer due & spent when order newly gets deducted or reversed
  if (order.customerId && !order.stockDeducted && stockDeducted) {
    const cust = await CustomerModel.findById(order.customerId);
    if (cust) {
      const prevDue = Number(cust.dueBalance ?? 0);
      const nextCustDue =
        nextDue > 0 ? Number((prevDue + nextDue).toFixed(2)) : prevDue;
      await CustomerModel.update({
        where: { id: order.customerId },
        data: {
          dueBalance: nextCustDue,
          totalSpent: Number((Number(cust.totalSpent ?? 0) + order.grandTotal).toFixed(2)),
          lastOrderAt: new Date(),
        },
      });
      if (nextDue > 0) {
        await CustomerLedgerModel.create({
          data: {
            organization: orgId,
            branch: order.branchId,
            customer: order.customerId,
            type: "sale_due",
            amount: nextDue,
            dueBefore: prevDue,
            dueAfter: nextCustDue,
            pointsBefore: Number(cust.loyaltyPoints ?? 0),
            pointsAfter: Number(cust.loyaltyPoints ?? 0),
            paymentMethod: "adjustment",
            referenceType: "order",
            referenceId: order.id,
            referenceCode: order.orderNumber,
            note: `Order dispatched due balance`,
            createdBy: userId || null,
          },
        });
      }
    }
  } else if (order.customerId && order.stockDeducted && stockDeducted) {
    const dueDelta = Number((nextDue - order.dueAmount).toFixed(2));
    if (Math.abs(dueDelta) >= 0.01) {
      const cust = await CustomerModel.findById(order.customerId);
      if (cust) {
        const prevDue = Number(cust.dueBalance ?? 0);
        const nextCustDue = Math.max(0, Number((prevDue + dueDelta).toFixed(2)));
        await CustomerModel.update({
          where: { id: order.customerId },
          data: { dueBalance: nextCustDue },
        });
        const ledgerPaymentMethod:
          | "adjustment"
          | "bank"
          | "card"
          | "cash"
          | "mobile_banking" =
          dueDelta >= 0
            ? "adjustment"
            : order.paymentMethod === "bank" ||
                order.paymentMethod === "card" ||
                order.paymentMethod === "mobile_banking"
              ? order.paymentMethod
              : "cash";
        await CustomerLedgerModel.create({
          data: {
            organization: orgId,
            branch: order.branchId,
            customer: order.customerId,
            type: dueDelta < 0 ? "payment_received" : "sale_due",
            amount: Math.abs(dueDelta),
            dueBefore: prevDue,
            dueAfter: nextCustDue,
            pointsBefore: Number(cust.loyaltyPoints ?? 0),
            pointsAfter: Number(cust.loyaltyPoints ?? 0),
            paymentMethod: ledgerPaymentMethod,
            referenceType: "order",
            referenceId: order.id,
            referenceCode: order.orderNumber,
            note:
              dueDelta < 0
                ? `Order payment received (${order.orderNumber})`
                : `Order due adjustment (${order.orderNumber})`,
            createdBy: userId || null,
          },
        });
      }
    }
  } else if (order.customerId && order.stockDeducted && !stockDeducted) {
    const cust = await CustomerModel.findById(order.customerId);
    if (cust) {
      const prevDue = Number(cust.dueBalance ?? 0);
      const nextCustDue =
        order.dueAmount > 0
          ? Math.max(0, Number((prevDue - order.dueAmount).toFixed(2)))
          : prevDue;
      await CustomerModel.update({
        where: { id: order.customerId },
        data: {
          dueBalance: nextCustDue,
          totalSpent: Math.max(
            0,
            Number((Number(cust.totalSpent ?? 0) - order.grandTotal).toFixed(2)),
          ),
        },
      });
    }
  }

  const fresh = await OrderModel.findById(order.id);
  const mappedOrder = mapOrderRow(fresh ?? { ...order, status: nextStatus });

  // Keep Finance ledger strictly synced with order's paid amount (0 on cancel/return)
  const financeTarget =
    nextStatus === "cancelled" || nextStatus === "returned" ? 0 : nextPaid;
  await Finance.syncPaid({
    orgId,
    branchId: mappedOrder.branchId,
    sourceApp: "orders",
    sourceId: mappedOrder.id,
    sourceRef: mappedOrder.orderNumber,
    targetAmount: financeTarget,
    accountId: financeAccountId ?? null,
    paymentMethod: mappedOrder.paymentMethod,
    note:
      nextStatus === "cancelled" || nextStatus === "returned"
        ? `Reversal: order ${mappedOrder.orderNumber} ${nextStatus}`
        : `Order payment (${mappedOrder.orderNumber})`,
    userId,
  }).catch(() => {});

  if (nextStatus !== order.status) {
    const label = nextStatus.replace(/_/g, " ");
    void Notification.send({
      orgId,
      branchId: mappedOrder.branchId,
      type: `order.${nextStatus}`,
      title: `Order ${mappedOrder.orderNumber} ${label}`,
      message: `${mappedOrder.customerName}'s order status changed from ${order.status.replace(/_/g, " ")} to ${label}.`,
      permission: "orders:view",
      excludeUserId: userId || null,
      metadata: {
        orderId: mappedOrder.id,
        orderNumber: mappedOrder.orderNumber,
        status: nextStatus,
        previousStatus: order.status,
      },
    }).catch(() => {});
  }

  if (nextStatus === "confirmed" && order.status !== "confirmed") {
    await maybeAutoCreateShipment(orgId, mappedOrder, userId);
  }

  return mappedOrder;
}

export async function deleteOrder(orderId: number, userId = 0): Promise<void> {
  const raw = await OrderModel.findById(orderId).catch(() => null);
  if (raw) {
    const row = mapOrderRow(raw);
    await Finance.syncPaid({
      orgId: row.organizationId,
      branchId: row.branchId,
      sourceApp: "orders",
      sourceId: row.id,
      sourceRef: row.orderNumber,
      targetAmount: 0,
      paymentMethod: row.paymentMethod,
      note: `Reversal: order ${row.orderNumber} deleted`,
      userId,
    }).catch(() => {});
  }
  await OrderModel.delete({ where: { id: orderId } });
}
