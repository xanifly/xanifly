import { OrganizationAppModel } from "xanos";
import { CustomerModel } from "../db";

export type CustomerOverviewOrder = {
  id: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  itemsCount: number;
  note: string | null;
  createdAt: string;
};

export type CustomerOverviewProduct = {
  key: string;
  productId: number | null;
  name: string;
  variantTitle: string | null;
  qty: number;
  ordersCount: number;
  totalSpent: number;
  lastBoughtAt: string;
};

export type CustomerOverviewBehavior = {
  totalOrders: number;
  deliveredCount: number;
  cancelledCount: number;
  returnedCount: number;
  activeCount: number;
  avgOrderValue: number;
  successRate: number | null;
  riskLevel: "trusted" | "moderate" | "high_risk" | "new";
};

export type CustomerOverviewData = {
  customer: {
    id: number;
    name: string;
    avatar: string | null;
    code: string | null;
    phone: string | null;
    email: string | null;
    company: string | null;
    customerType: string;
    status: string;
    address: string | null;
    city: string | null;
    totalSpent: number;
    ordersCount: number;
    dueBalance: number;
    creditLimit: number;
    loyaltyPoints: number;
    note: string | null;
    createdAt: string;
  } | null;
  hasOrdersApp: boolean;
  behavior: CustomerOverviewBehavior;
  orders: CustomerOverviewOrder[];
  products: CustomerOverviewProduct[];
};

const EMPTY_BEHAVIOR: CustomerOverviewBehavior = {
  totalOrders: 0,
  deliveredCount: 0,
  cancelledCount: 0,
  returnedCount: 0,
  activeCount: 0,
  avgOrderValue: 0,
  successRate: null,
  riskLevel: "new",
};

export async function fetchCustomerOverview(args?: {
  orgId?: number;
  customerId?: number;
}): Promise<CustomerOverviewData> {
    const orgId = Number(args?.orgId ?? 0);
    const customerId = Number(args?.customerId ?? 0);
    if (!orgId || !customerId) {
      return {
        customer: null,
        hasOrdersApp: false,
        behavior: EMPTY_BEHAVIOR,
        orders: [],
        products: [],
      };
    }

    let customerRow: any = null;
    try {
      const found = await CustomerModel.findById(customerId);
      customerRow = Array.isArray(found) ? found[0] : found;
      if (customerRow) {
        const ownerOrg = Number(
          customerRow.organization?.id ?? customerRow.organization ?? 0,
        );
        if (ownerOrg > 0 && ownerOrg !== orgId) {
          customerRow = null;
        }
      }
    } catch {
      customerRow = null;
    }

    if (!customerRow) {
      return {
        customer: null,
        hasOrdersApp: false,
        behavior: EMPTY_BEHAVIOR,
        orders: [],
        products: [],
      };
    }

    let hasOrdersApp = false;
    try {
      const installedApps = (await OrganizationAppModel.find({
        where: { organization: orgId },
      })) as any[];
      const installedSet = new Set(
        (installedApps ?? []).map((a: any) => String(a.app ?? a.appId ?? "")),
      );
      hasOrdersApp = installedSet.has("orders");
    } catch {
      hasOrdersApp = false;
    }

    let orders: CustomerOverviewOrder[] = [];
    let products: CustomerOverviewProduct[] = [];
    let behavior: CustomerOverviewBehavior = { ...EMPTY_BEHAVIOR };

    if (hasOrdersApp) {
      try {
        const { OrderItemModel, OrderModel } = await import("@xanos/orders/db");
        const orderRows = (await OrderModel.find({
          where: { organization: orgId, customer: customerId },
          order: { createdAt: "desc" },
          limit: { take: 50 },
        })) as any[];

        let deliveredCount = 0;
        let cancelledCount = 0;
        let returnedCount = 0;
        let activeCount = 0;
        let deliveredSpent = 0;
        const orderDateById = new Map<number, string>();

        for (const o of orderRows ?? []) {
          const oid = Number(o.id);
          const createdAt = o.createdAt ? new Date(o.createdAt).toISOString() : "";
          orderDateById.set(oid, createdAt);
          const st = String(o.status ?? "pending");
          const total = Number(o.grandTotal ?? 0);
          if (st === "delivered" || st === "partial_delivered") {
            deliveredCount++;
            deliveredSpent += total;
          } else if (st === "cancelled") {
            cancelledCount++;
          } else if (st === "returned") {
            returnedCount++;
          } else {
            activeCount++;
          }
        }

        const totalOrders = (orderRows ?? []).length;
        const finalized = deliveredCount + cancelledCount + returnedCount;
        const successRate =
          finalized > 0 ? Math.round((deliveredCount / finalized) * 100) : null;
        const riskLevel: CustomerOverviewBehavior["riskLevel"] =
          successRate === null
            ? "new"
            : successRate >= 80
              ? "trusted"
              : successRate >= 50
                ? "moderate"
                : "high_risk";
        const totalRevenue = (orderRows ?? []).reduce(
          (sum, o) => sum + Number(o.grandTotal ?? 0),
          0,
        );

        behavior = {
          totalOrders,
          deliveredCount,
          cancelledCount,
          returnedCount,
          activeCount,
          avgOrderValue:
            deliveredCount > 0
              ? Math.round(deliveredSpent / deliveredCount)
              : totalOrders > 0
                ? Math.round(totalRevenue / totalOrders)
                : 0,
          successRate,
          riskLevel,
        };

        orders = (orderRows ?? []).map((o: any) => ({
          id: Number(o.id),
          orderNumber: String(o.orderNumber ?? `#${o.id}`),
          status: String(o.status ?? "pending"),
          paymentStatus: String(o.paymentStatus ?? "unpaid"),
          paymentMethod: String(o.paymentMethod ?? "cod"),
          grandTotal: Number(o.grandTotal ?? 0),
          paidAmount: Number(o.paidAmount ?? 0),
          dueAmount: Number(o.dueAmount ?? 0),
          itemsCount: Number(o.itemsCount ?? 0),
          note: o.note ? String(o.note) : null,
          createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : "",
        }));

        // Aggregate purchased products across recent orders
        const prodMap = new Map<
          string,
          CustomerOverviewProduct & { _orderIds: Set<number> }
        >();
        for (const o of (orderRows ?? []).slice(0, 30)) {
          const oid = Number(o.id);
          const createdAt = orderDateById.get(oid) ?? "";
          const items = (await OrderItemModel.find({
            where: { organization: orgId, order: oid },
          })) as any[];
          for (const item of items ?? []) {
            const name = String(item.productName ?? "").trim();
            if (!name) continue;
            const productId =
              Number(item.product?.id ?? item.product ?? 0) || null;
            const variantTitle =
              item.variantTitle && String(item.variantTitle) !== "Default"
                ? String(item.variantTitle)
                : null;
            const key = variantTitle ? `${name}::${variantTitle}` : name;
            const qty = Number(item.quantity ?? 0);
            const lineTotal = Number(item.lineTotal ?? 0);
            const existing = prodMap.get(key);
            if (existing) {
              if (!existing.productId && productId) {
                existing.productId = productId;
              }
              existing.qty += qty;
              existing.totalSpent += lineTotal;
              existing._orderIds.add(oid);
              existing.ordersCount = existing._orderIds.size;
              if (createdAt && (!existing.lastBoughtAt || createdAt > existing.lastBoughtAt)) {
                existing.lastBoughtAt = createdAt;
              }
            } else {
              prodMap.set(key, {
                key,
                productId,
                name,
                variantTitle,
                qty,
                ordersCount: 1,
                totalSpent: lineTotal,
                lastBoughtAt: createdAt,
                _orderIds: new Set([oid]),
              });
            }
          }
        }

        products = [...prodMap.values()]
          .map(({ _orderIds: _, ...rest }) => rest)
          .sort((a, b) => b.qty - a.qty || b.totalSpent - a.totalSpent);
      } catch {
        // orders package unavailable
      }
    }

    let resolvedAvatar: string | null = customerRow.avatar
      ? String(customerRow.avatar)
      : null;
    if (!resolvedAvatar) {
      try {
        const { ChatConversationModel } = await import("@xanos/chat/db");
        const convRows = (await ChatConversationModel.find({
          where: { organization: orgId, customerId: Number(customerRow.id) },
          select: { contactAvatar: true },
          order: { lastMessageAt: "desc" },
          limit: { take: 10, skip: 0 },
        })) as any[];
        const withPhoto = (convRows ?? []).find(
          (r: any) =>
            typeof r?.contactAvatar === "string" &&
            r.contactAvatar.trim().length > 0,
        );
        if (withPhoto) {
          resolvedAvatar = String(withPhoto.contactAvatar).trim();
        }
      } catch {
        // chat package unavailable
      }
    }

    return {
      customer: {
        id: Number(customerRow.id),
        name: String(customerRow.name ?? ""),
        avatar: resolvedAvatar,
        code: customerRow.code ? String(customerRow.code) : null,
        phone: customerRow.phone ? String(customerRow.phone) : null,
        email: customerRow.email ? String(customerRow.email) : null,
        company: customerRow.company ? String(customerRow.company) : null,
        customerType: String(customerRow.customerType ?? "retail"),
        status: String(customerRow.status ?? "active"),
        address: customerRow.address ? String(customerRow.address) : null,
        city: customerRow.city ? String(customerRow.city) : null,
        totalSpent: Number(customerRow.totalSpent ?? 0),
        ordersCount: Number(customerRow.ordersCount ?? 0),
        dueBalance: Number(customerRow.dueBalance ?? 0),
        creditLimit: Number(customerRow.creditLimit ?? 0),
        loyaltyPoints: Number(customerRow.loyaltyPoints ?? 0),
        note: customerRow.note ? String(customerRow.note) : null,
        createdAt: customerRow.createdAt
          ? new Date(customerRow.createdAt).toISOString()
          : "",
      },
      hasOrdersApp,
      behavior,
      orders,
      products,
    };
}
