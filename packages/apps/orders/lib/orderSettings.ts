import {
  extractRelationId,
  getNamespaceSettings,
  setNamespaceSettings,
} from "xanos";
import { OrderItemModel, OrderModel } from "../db";

export type DuplicateOrderAction = "flag" | "block";

export type OrderSettingsData = {
  duplicateDetectionEnabled: boolean;
  duplicateWindowMinutes: number;
  duplicateAction: DuplicateOrderAction;
  duplicateMatchCustomer: boolean;
  duplicateMatchPhone: boolean;
  duplicateMatchProduct: boolean;
  rateLimitEnabled: boolean;
  rateLimitMaxOrders: number;
  rateLimitWindowMinutes: number;
  autoCancelEnabled: boolean;
  autoCancelDays: number;
};

const ORDERS_NAMESPACE = "orders";

export const DEFAULT_ORDER_SETTINGS: OrderSettingsData = {
  duplicateDetectionEnabled: true,
  duplicateWindowMinutes: 10,
  duplicateAction: "flag",
  duplicateMatchCustomer: true,
  duplicateMatchPhone: true,
  duplicateMatchProduct: true,
  rateLimitEnabled: false,
  rateLimitMaxOrders: 2,
  rateLimitWindowMinutes: 5,
  autoCancelEnabled: false,
  autoCancelDays: 7,
};

function normalizeSettings(raw: Partial<OrderSettingsData>): OrderSettingsData {
  const windowMinutes = Math.min(
    10080,
    Math.max(
      1,
      Math.round(
        Number(
          raw.duplicateWindowMinutes ??
            DEFAULT_ORDER_SETTINGS.duplicateWindowMinutes,
        ) || DEFAULT_ORDER_SETTINGS.duplicateWindowMinutes,
      ),
    ),
  );
  const rateLimitMaxOrders = Math.min(
    100,
    Math.max(
      1,
      Math.round(
        Number(
          raw.rateLimitMaxOrders ?? DEFAULT_ORDER_SETTINGS.rateLimitMaxOrders,
        ) || DEFAULT_ORDER_SETTINGS.rateLimitMaxOrders,
      ),
    ),
  );
  const rateLimitWindowMinutes = Math.min(
    10080,
    Math.max(
      1,
      Math.round(
        Number(
          raw.rateLimitWindowMinutes ??
            DEFAULT_ORDER_SETTINGS.rateLimitWindowMinutes,
        ) || DEFAULT_ORDER_SETTINGS.rateLimitWindowMinutes,
      ),
    ),
  );
  const autoCancelDays = Math.min(
    90,
    Math.max(
      1,
      Math.round(
        Number(raw.autoCancelDays ?? DEFAULT_ORDER_SETTINGS.autoCancelDays) ||
          DEFAULT_ORDER_SETTINGS.autoCancelDays,
      ),
    ),
  );
  const action: DuplicateOrderAction =
    raw.duplicateAction === "block" ? "block" : "flag";
  return {
    duplicateDetectionEnabled:
      raw.duplicateDetectionEnabled !== undefined
        ? Boolean(raw.duplicateDetectionEnabled)
        : DEFAULT_ORDER_SETTINGS.duplicateDetectionEnabled,
    duplicateWindowMinutes: windowMinutes,
    duplicateAction: action,
    duplicateMatchCustomer:
      raw.duplicateMatchCustomer !== undefined
        ? Boolean(raw.duplicateMatchCustomer)
        : DEFAULT_ORDER_SETTINGS.duplicateMatchCustomer,
    duplicateMatchPhone:
      raw.duplicateMatchPhone !== undefined
        ? Boolean(raw.duplicateMatchPhone)
        : DEFAULT_ORDER_SETTINGS.duplicateMatchPhone,
    duplicateMatchProduct:
      raw.duplicateMatchProduct !== undefined
        ? Boolean(raw.duplicateMatchProduct)
        : DEFAULT_ORDER_SETTINGS.duplicateMatchProduct,
    rateLimitEnabled:
      raw.rateLimitEnabled !== undefined
        ? Boolean(raw.rateLimitEnabled)
        : DEFAULT_ORDER_SETTINGS.rateLimitEnabled,
    rateLimitMaxOrders,
    rateLimitWindowMinutes,
    autoCancelEnabled:
      raw.autoCancelEnabled !== undefined
        ? Boolean(raw.autoCancelEnabled)
        : DEFAULT_ORDER_SETTINGS.autoCancelEnabled,
    autoCancelDays,
  };
}

export async function getOrderSettings(
  orgId: number,
): Promise<OrderSettingsData> {
  if (!orgId) return { ...DEFAULT_ORDER_SETTINGS };
  const raw = await getNamespaceSettings<OrderSettingsData>(
    orgId,
    ORDERS_NAMESPACE,
    DEFAULT_ORDER_SETTINGS,
  );
  return normalizeSettings(raw);
}

export async function saveOrderSettings(
  orgId: number,
  patch: Partial<OrderSettingsData>,
): Promise<OrderSettingsData> {
  const next = normalizeSettings({ ...DEFAULT_ORDER_SETTINGS, ...patch });
  if (!orgId) return next;
  await setNamespaceSettings<OrderSettingsData>(orgId, ORDERS_NAMESPACE, next);
  return next;
}

export type DuplicateOrderCheckResult = {
  isDuplicate: boolean;
  action: DuplicateOrderAction;
  matchedOrderId: number | null;
  matchedOrderNumber: string | null;
  windowMinutes: number;
};

function parseUtcMs(value: string | Date | undefined): number {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const s = String(value).trim();
  if (!s) return 0;
  // Normalize MySQL "YYYY-MM-DD HH:mm:ss" (UTC) to ISO UTC so browsers don't treat it as local time
  const iso =
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(s) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)
      ? `${s.replace(" ", "T")}Z`
      : s;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Checks whether a matching non-cancelled/non-returned order already exists
 * within the org's configured duplicate detection window.
 */
export async function checkDuplicateOrder(params: {
  orgId: number;
  customerId?: number | null;
  customerPhone?: string | null;
  productNames?: string[];
  excludeOrderId?: number;
}): Promise<DuplicateOrderCheckResult> {
  const settings = await getOrderSettings(params.orgId);
  const empty: DuplicateOrderCheckResult = {
    isDuplicate: false,
    action: settings.duplicateAction,
    matchedOrderId: null,
    matchedOrderNumber: null,
    windowMinutes: settings.duplicateWindowMinutes,
  };

  if (!params.orgId || !settings.duplicateDetectionEnabled) {
    return empty;
  }

  const orFilters: Array<Record<string, any>> = [];
  if (settings.duplicateMatchCustomer && params.customerId) {
    orFilters.push({ customer: Number(params.customerId) });
  }
  const phone = params.customerPhone?.trim();
  if (settings.duplicateMatchPhone && phone) {
    orFilters.push({ customerPhone: phone });
  }
  if (orFilters.length === 0) {
    return empty;
  }

  const sinceMs = Date.now() - settings.duplicateWindowMinutes * 60 * 1000;

  let rawCandidates: Array<{
    id: number;
    orderNumber: string;
    status?: string;
    createdAt?: string | Date;
  }> = [];
  try {
    rawCandidates = (await OrderModel.find({
      where: {
        organization: params.orgId,
        OR: orFilters,
      } as any,
      select: { id: true, orderNumber: true, status: true, createdAt: true },
      order: { id: "desc" },
      limit: { take: 20, skip: 0 },
    })) as typeof rawCandidates;
  } catch (err) {
    console.error("[checkDuplicateOrder] Failed to query recent orders:", err);
    return empty;
  }

  const candidates = (rawCandidates ?? []).filter((c) => {
    if (params.excludeOrderId && Number(c.id) === Number(params.excludeOrderId)) {
      return false;
    }
    const status = String(c.status ?? "");
    if (status === "cancelled" || status === "returned") {
      return false;
    }
    const ts = parseUtcMs(c.createdAt);
    return ts > 0 && ts >= sinceMs;
  });

  if (candidates.length === 0) {
    return empty;
  }

  const targetProducts = (params.productNames ?? [])
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  if (!settings.duplicateMatchProduct || targetProducts.length === 0) {
    const match = candidates[0];
    if (!match) return empty;
    return {
      isDuplicate: true,
      action: settings.duplicateAction,
      matchedOrderId: Number(match.id),
      matchedOrderNumber: String(match.orderNumber),
      windowMinutes: settings.duplicateWindowMinutes,
    };
  }

  const candidateIds = candidates.map((c) => Number(c.id));
  let items: Array<{ order: any; productName?: string }> = [];
  try {
    items = (await OrderItemModel.find({
      where: {
        organization: params.orgId,
        order: { in: candidateIds },
      },
    })) as typeof items;
  } catch (err) {
    console.error("[checkDuplicateOrder] Failed to query order items:", err);
    return empty;
  }

  const productsByOrder = new Map<number, Set<string>>();
  for (const item of items ?? []) {
    const oid = extractRelationId(item.order);
    const name = String(item.productName ?? "").trim().toLowerCase();
    if (!oid || !name) continue;
    if (!productsByOrder.has(oid)) productsByOrder.set(oid, new Set());
    productsByOrder.get(oid)!.add(name);
  }

  for (const candidate of candidates) {
    const existingSet = productsByOrder.get(Number(candidate.id));
    if (!existingSet) continue;
    const hasOverlap = targetProducts.some((p) => existingSet.has(p));
    if (hasOverlap) {
      return {
        isDuplicate: true,
        action: settings.duplicateAction,
        matchedOrderId: Number(candidate.id),
        matchedOrderNumber: String(candidate.orderNumber),
        windowMinutes: settings.duplicateWindowMinutes,
      };
    }
  }

  return empty;
}

export type OrderRateLimitResult = {
  isLimited: boolean;
  count: number;
  maxOrders: number;
  windowMinutes: number;
};

/**
 * Checks whether a customer (by ID or phone) has reached the configured
 * maximum number of non-cancelled/non-returned orders within the rate limit window.
 */
export async function checkOrderRateLimit(params: {
  orgId: number;
  customerId?: number | null;
  customerPhone?: string | null;
  excludeOrderId?: number;
}): Promise<OrderRateLimitResult> {
  const settings = await getOrderSettings(params.orgId);
  const empty: OrderRateLimitResult = {
    isLimited: false,
    count: 0,
    maxOrders: settings.rateLimitMaxOrders,
    windowMinutes: settings.rateLimitWindowMinutes,
  };

  if (!params.orgId || !settings.rateLimitEnabled) {
    return empty;
  }

  const orFilters: Array<Record<string, any>> = [];
  if (params.customerId) {
    orFilters.push({ customer: Number(params.customerId) });
  }
  const phone = params.customerPhone?.trim();
  if (phone) {
    orFilters.push({ customerPhone: phone });
  }
  if (orFilters.length === 0) {
    return empty;
  }

  const sinceMs = Date.now() - settings.rateLimitWindowMinutes * 60 * 1000;
  let rows: Array<{
    id: number;
    status?: string;
    createdAt?: string | Date;
  }> = [];
  try {
    rows = (await OrderModel.find({
      where: {
        organization: params.orgId,
        OR: orFilters,
      } as any,
      select: { id: true, status: true, createdAt: true },
      order: { id: "desc" },
      limit: { take: Math.max(20, settings.rateLimitMaxOrders + 10), skip: 0 },
    })) as typeof rows;
  } catch (err) {
    console.error("[checkOrderRateLimit] Failed to query recent orders:", err);
    return empty;
  }

  const count = (rows ?? []).filter((r) => {
    if (params.excludeOrderId && Number(r.id) === Number(params.excludeOrderId)) {
      return false;
    }
    const status = String(r.status ?? "");
    if (status === "cancelled" || status === "returned") {
      return false;
    }
    const ts = parseUtcMs(r.createdAt);
    return ts > 0 && ts >= sinceMs;
  }).length;

  return {
    isLimited: count >= settings.rateLimitMaxOrders,
    count,
    maxOrders: settings.rateLimitMaxOrders,
    windowMinutes: settings.rateLimitWindowMinutes,
  };
}

export type AutoCancelResult = {
  cancelledCount: number;
  cancelledOrderNumbers: string[];
};

/**
 * Cancels stale `pending` or `no_response` orders older than `autoCancelDays`
 * when auto-cancellation is enabled in Order Settings.
 */
export async function runAutoCancelOrders(
  orgId: number,
): Promise<AutoCancelResult> {
  const settings = await getOrderSettings(orgId);
  if (!orgId || !settings.autoCancelEnabled) {
    return { cancelledCount: 0, cancelledOrderNumbers: [] };
  }

  const cutoffMs = Date.now() - settings.autoCancelDays * 24 * 60 * 60 * 1000;
  const rows = (await OrderModel.find({
    where: {
      organization: orgId,
      OR: [{ status: "pending" }, { status: "no_response" }],
    } as any,
    select: { id: true, orderNumber: true, status: true, createdAt: true },
  })) as Array<{
    id: number;
    orderNumber: string;
    status?: string;
    createdAt?: string | Date;
  }>;

  const stale = (rows ?? []).filter((r) => {
    const ts = parseUtcMs(r.createdAt);
    return ts > 0 && ts < cutoffMs;
  });

  const cancelledOrderNumbers: string[] = [];
  for (const order of stale) {
    await OrderModel.update({
      where: { id: Number(order.id) },
      data: { status: "cancelled", dueAmount: 0 },
    });
    cancelledOrderNumbers.push(String(order.orderNumber));
  }

  return {
    cancelledCount: cancelledOrderNumbers.length,
    cancelledOrderNumbers,
  };
}
