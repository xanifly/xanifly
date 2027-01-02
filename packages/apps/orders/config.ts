import { BarChart3, Plus, ShoppingBag } from "lucide-react";
import type { AppConfig } from "xanos";
import { CustomerModel } from "@xanos/customers/db";
import { getDhakaDayRange, getDhakaMonthRange } from "@/workspace-ai/dateContext";
import { OrdersDocs } from "./docs";
import { orderDrawers } from "./drawers";
import { ordersPermission } from "./permission";
import { orderWidgets } from "./widgets";
import { OrderItemModel, OrderModel } from "./db";
import { checkDuplicateOrder, checkOrderRateLimit } from "./lib/orderSettings";

const config: AppConfig = {
  type: "app",
  id: "orders",
  name: "Orders",
  description: "Manage customer sales orders, fulfillment, and returns.",
  icon: ShoppingBag,
  color: "#f97316",
  category: "sales",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "manufacturing_production",
    "transportation_logistics",
  ],
  order: 40,
  appdocs: OrdersDocs,
  onUninstall: {
    message:
      "Uninstalling Orders will permanently delete all sales orders, fulfillment records, and return logs.",
    callback() {},
  },
  permissions: ordersPermission,
  widgets: orderWidgets,
  drawers: orderDrawers,
  contextMenu: [
    {
      label: "New Order",
      icon: Plus,
      drawer: "orders:create",
      permission: "create",
    },
    {
      label: "Order Reports",
      icon: BarChart3,
      href: "/reports",
      permission: "view",
    },
  ],
  apps: {
    reviews: {
      entityType: "order",
      label: "Order",
      sidebar: {
        label: "Orders",
        icon: ShoppingBag,
        description: "Order delivery & packaging reviews",
      },
      defaultCriteria: ["Delivery Speed", "Packaging", "Accuracy"],
      async loadTargets({
        orgId,
        search,
      }: {
        orgId: number;
        search?: string;
      }) {
        const q = search?.trim() ?? "";
        const rows = (await OrderModel.find({
          where: {
            organization: orgId,
            ...(q
              ? {
                  OR: [
                    { orderNumber: { contains: q } },
                    { customerName: { contains: q } },
                  ],
                }
              : {}),
          },
          select: { id: true, orderNumber: true, customerName: true },
          order: { id: "desc" },
          limit: { take: 50 },
        }).catch(() => [])) as any[];
        return (rows ?? []).map((r) => ({
          id: Number(r.id),
          name: String(r.orderNumber || `Order #${r.id}`),
          subtitle: r.customerName ? String(r.customerName) : null,
        }));
      },
      async loadRaters({
        orgId,
        search,
      }: {
        orgId: number;
        search?: string;
      }) {
        const q = search?.trim() ?? "";
        const rows = (await CustomerModel.find({
          where: {
            organization: orgId,
            ...(q
              ? {
                  OR: [
                    { name: { contains: q } },
                    { phone: { contains: q } },
                    { email: { contains: q } },
                  ],
                }
              : {}),
          },
          select: { id: true, name: true, phone: true, email: true },
          order: { name: "asc" },
          limit: { take: 50 },
        }).catch(() => [])) as any[];
        return (rows ?? []).map((r) => ({
          id: Number(r.id),
          name: String(r.name ?? `Customer #${r.id}`),
          subtitle: r.phone || r.email || null,
        }));
      },
    },
  },
  ai: {
    models: {
      OrderModel,
      OrderItemModel,
    },
    navigate: [
      { name: "orders_overview", url: "/orders", description: "Orders overview dashboard" },
      { name: "orders_list", url: "/orders/list", description: "All orders list" },
      { name: "orders_pending", url: "/orders/pending", description: "Pending orders awaiting confirmation" },
      { name: "orders_confirmed", url: "/orders/confirmed", description: "Confirmed orders ready to fulfill" },
      { name: "orders_follow_up", url: "/orders/follow-up", description: "Orders needing customer follow-up" },
      { name: "orders_returns", url: "/orders/returns", description: "Returned and refunded orders" },
      { name: "orders_reports", url: "/orders/reports", description: "Order sales and fulfillment reports" },
      { name: "orders_settings", url: "/orders/settings", description: "Order settings and duplicate order detection rules" },
    ],
    actions: [
      {
        name: "open_order_drawer",
        description:
          "Open the New Order creation drawer ONLY when the user explicitly asks to open the form/drawer.",
        drawer: "orders:create",
      },
      {
        name: "view_order",
        description: "Open the order details drawer for a specific order.",
        drawer: "orders:view",
        parameters: {
          type: "object",
          properties: {
            order_id: { type: "number", description: "Order ID to view" },
          },
        },
      },
    ],
    system: [
      {
        title: "Orders & Receipts",
        scope: "customer",
        prompt: `
- **ALWAYS confirm before placing an order:** Even after collecting product, variant/size, quantity, real phone number, delivery address, and payment method, do NOT call \`orders.create_order\` immediately.
- If \`CURRENT CUSTOMER\` already has a \`Phone\` and \`Saved Address\`, reuse them directly and jump straight to the order confirmation summary (do NOT re-ask for info you already have — just let the customer confirm or update it!).
- First show a short order summary (item, variant, qty, total, phone, address, payment method) and ask the customer to confirm. If button/quick-reply tools are available on this channel, call \`send_buttons\` (or \`send_quick_replies\`) with \`Confirm Order\` (payload \`CONFIRM_ORDER\`) and \`Cancel\` (payload \`CANCEL_ORDER\`) in the same turn.
- Only call \`orders.create_order\` after the customer explicitly confirms (\`[selected: CONFIRM_ORDER]\` or a clear "yes"/"confirm"/"অর্ডার কনফার্ম"). If they select \`CANCEL_ORDER\` or decline, politely cancel the draft and do not create an order.
- Never confirm an order as placed unless \`orders.create_order\` returned \`ok: true\` with a real \`ORD-\` number. Always include that \`ORD-\` number and call \`send_receipt\` (when available) using the exact \`grandTotal\`, \`items\`, and \`imageUrl\` returned by tools (never \`totalCost: 0\`).
- For "my orders" / previous order questions without an \`ORD-\` number, call \`orders.my_orders\` using the customer's phone or name from \`CURRENT CUSTOMER\`.
- Never invent placeholder phone numbers (like \`01700000000\`) or fake addresses. If missing, ask politely first.
        `.trim(),
      },
      {
        title: "Order & Cancellation Rules",
        scope: "workspace",
        prompt: `
- Always prefer typed order tools first: \`create_order\` (validates items, computes totals, Asia/Dhaka \`ORD-\`), \`confirm_order\`, and \`cancel_order\` (checks active shipments and warns, sets Due 0).
- When the user says "COD" / "cash on delivery", set \`paymentMethod: "cod"\` (never \`"cash"\`) and \`source: "manual"\` (never \`"pos"\` unless the user explicitly mentions POS).
- Never put a customer address inside \`note\` — use the proper \`address\` field if present.
- If the user says "order" / "অর্ডার", ALWAYS call \`cancel_order\` (never a shipment tool), even if a shipment was just discussed.
- Use \`orders.sales_summary\` for sales, today/month totals, and status counts.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "orders.sales_summary",
        description:
          "Get exact organization-wide order & sales totals in one call: today, yesterday, this month, all-time valid sales, and counts by status (pending, confirmed, processing, shipped, delivered, cancelled, returned).",
        scope: "workspace",
        parameters: {
          type: "object",
          properties: {
            period: {
              type: "string",
              description: "Optional focus: today, yesterday, month, or all (default all).",
              enum: ["today", "yesterday", "month", "all"],
            },
          },
        },
        async execute(_args, ctx) {
          const today = getDhakaDayRange(0);
          const yesterday = getDhakaDayRange(-1);
          const month = getDhakaMonthRange();
          const todayStart = today.start.getTime();
          const todayEnd = today.end.getTime();
          const yesterdayStart = yesterday.start.getTime();
          const yesterdayEnd = yesterday.end.getTime();
          const monthStart = month.start.getTime();
          const monthEnd = month.end.getTime();

          const rows = (await OrderModel.find({
            where: { organization: ctx.orgId },
            select: {
              status: true,
              grandTotal: true,
              dueAmount: true,
              createdAt: true,
            },
          })) as Array<{
            status?: string;
            grandTotal?: number;
            dueAmount?: number;
            createdAt?: string | Date;
          }>;

          const byStatus = {
            pending: 0,
            no_response: 0,
            confirmed: 0,
            shipped: 0,
            delivered: 0,
            cancelled: 0,
            returned: 0,
          };
          let todayOrders = 0;
          let todaySales = 0;
          let yesterdayOrders = 0;
          let yesterdaySales = 0;
          let monthOrders = 0;
          let monthSales = 0;
          let allTimeSales = 0;
          let allTimeDue = 0;

          for (const row of rows ?? []) {
            const status = String(row.status ?? "");
            if (status in byStatus) {
              byStatus[status as keyof typeof byStatus] += 1;
            }
            if (status === "cancelled" || status === "returned") continue;

            const grandTotal = Number(row.grandTotal ?? 0);
            const dueAmount = Number(row.dueAmount ?? 0);
            allTimeSales += grandTotal;
            allTimeDue += dueAmount;

            const ts = row.createdAt ? new Date(row.createdAt).getTime() : 0;
            if (!Number.isFinite(ts) || ts <= 0) continue;
            if (ts >= todayStart && ts <= todayEnd) {
              todayOrders += 1;
              todaySales += grandTotal;
            }
            if (ts >= yesterdayStart && ts <= yesterdayEnd) {
              yesterdayOrders += 1;
              yesterdaySales += grandTotal;
            }
            if (ts >= monthStart && ts <= monthEnd) {
              monthOrders += 1;
              monthSales += grandTotal;
            }
          }

          const data = {
            today: { date: today.ymd, orders: todayOrders, sales: todaySales },
            yesterday: {
              date: yesterday.ymd,
              orders: yesterdayOrders,
              sales: yesterdaySales,
            },
            thisMonth: {
              month: month.ym,
              orders: monthOrders,
              sales: monthSales,
            },
            allTime: {
              totalOrders: (rows ?? []).length,
              sales: allTimeSales,
              due: allTimeDue,
            },
            byStatus,
          };

          return {
            ok: true,
            message: `Today: ${data.today.orders} orders (${data.today.sales}), Pending: ${data.byStatus.pending}, This month: ${data.thisMonth.sales}.`,
            data,
          };
        },
      },
      {
        name: "orders.check_status",
        description:
          "Look up a customer's order status and total by order number (e.g. ORD-261225-1234).",
        scope: "customer",
        parameters: {
          type: "object",
          properties: {
            orderNumber: {
              type: "string",
              description: "Order number (e.g. ORD-...).",
            },
          },
          required: ["orderNumber"],
        },
        async execute(args, ctx) {
          const orderNumber = String(args.orderNumber ?? "").trim();
          if (!orderNumber) {
            return { ok: false, message: "Order number is required." };
          }
          const order = await OrderModel.findOne({
            where: { organization: ctx.orgId, orderNumber },
            select: {
              orderNumber: true,
              status: true,
              paymentStatus: true,
              paymentMethod: true,
              grandTotal: true,
              itemsCount: true,
            },
          });
          if (!order) {
            return { ok: false, message: `Order "${orderNumber}" not found.` };
          }
          return {
            ok: true,
            message: `Order ${order.orderNumber} is currently ${order.status}.`,
            data: order,
          };
        },
      },
      {
        name: "orders.my_orders",
        description:
          "Look up a customer's recent orders by their phone number or name (use when they ask 'my orders', 'baki order gula', or don't remember their exact ORD- number).",
        scope: "customer",
        parameters: {
          type: "object",
          properties: {
            phone: {
              type: "string",
              description: "Customer phone number.",
            },
            name: {
              type: "string",
              description: "Customer name fallback.",
            },
          },
        },
        async execute(args, ctx) {
          const phone = String(args.phone ?? "").trim();
          const name = String(args.name ?? "").trim();
          if (!phone && !name) {
            return { ok: false, message: "Customer phone or name is required." };
          }
          const orFilters: Array<Record<string, any>> = [];
          if (phone) orFilters.push({ customerPhone: { contains: phone } });
          if (name && name.toLowerCase() !== "unknown") {
            orFilters.push({ customerName: { contains: name, mode: "insensitive" } });
          }
          const rows = await OrderModel.find({
            where: {
              organization: ctx.orgId,
              OR: orFilters,
            },
            select: {
              orderNumber: true,
              customerName: true,
              customerPhone: true,
              status: true,
              paymentMethod: true,
              paymentStatus: true,
              grandTotal: true,
              itemsCount: true,
              createdAt: true,
            },
            order: { id: "desc" },
            limit: { take: 10, skip: 0 },
          });
          const list = Array.isArray(rows) ? rows : [];
          if (list.length === 0) {
            return { ok: true, message: "No orders found for this customer.", data: [] };
          }
          return {
            ok: true,
            message: `Found ${list.length} order(s).`,
            data: list,
          };
        },
      },
      {
        name: "orders.create_order",
        description:
          "Create a real PENDING order in the database after the customer has confirmed the item(s), phone number, delivery address, and payment method (e.g. COD). Returns the real orderNumber (ORD-...) to share with the customer.",
        scope: "customer",
        parameters: {
          type: "object",
          properties: {
            customerName: {
              type: "string",
              description: "Customer name (use their chat name if not given).",
            },
            customerPhone: {
              type: "string",
              description: "Customer phone number.",
            },
            address: {
              type: "string",
              description: "Full delivery address.",
            },
            productName: {
              type: "string",
              description: "Exact product name ordered.",
            },
            variantTitle: {
              type: "string",
              description: "Selected variant/size (e.g. M, L, XL, Default).",
            },
            quantity: {
              type: "number",
              description: "Quantity ordered (default 1, must be > 0).",
            },
            unitPrice: {
              type: "number",
              description: "Unit selling price of the product.",
            },
            paymentMethod: {
              type: "string",
              description: 'Payment method: "cod", "cash", "mobile_banking", "card", or "bank".',
            },
            source: {
              type: "string",
              description: 'Channel source (e.g. "facebook", "instagram", "whatsapp", "online").',
            },
          },
          required: ["customerPhone", "address", "productName", "unitPrice"],
        },
        async execute(args, ctx) {
          const customerName = String(args.customerName ?? "Social Customer").trim() || "Social Customer";
          const customerPhone = String(args.customerPhone ?? "").trim();
          const address = String(args.address ?? "").trim();
          const productName = String(args.productName ?? "").trim();
          const variantTitle = String(args.variantTitle ?? "Default").trim() || "Default";
          const quantity = Math.max(1, Number(args.quantity ?? 1) || 1);
          const unitPrice = Math.max(0, Number(args.unitPrice ?? 0) || 0);
          const rawMethod = String(args.paymentMethod ?? "cod").trim().toLowerCase();
          const paymentMethod = (
            ["cod", "cash", "card", "bank", "mobile_banking", "due"].includes(rawMethod)
              ? rawMethod
              : "cod"
          ) as "cod" | "cash" | "card" | "bank" | "mobile_banking" | "due";
          const source = String(args.source ?? "facebook").trim().toLowerCase() || "facebook";

          if (!customerPhone || !address || !productName) {
            return {
              ok: false,
              message: "customerPhone, address, and productName are required.",
            };
          }
          if (/^(01[3-9]0{7,}|0{6,}|1{6,}|123456)/.test(customerPhone.replace(/\D/g, ""))) {
            return {
              ok: false,
              message: "Invalid/placeholder phone number. Ask the customer for their real phone number before creating the order.",
            };
          }

          const lineTotal = Number((unitPrice * quantity).toFixed(2));
          const datePart = getDhakaDayRange(0).ymd.slice(2).replace(/-/g, "");
          const randPart = String(Math.floor(1000 + Math.random() * 9000));
          const orderNumber = `ORD-${datePart}-${randPart}`;

          let branchId = Number(ctx.branchId ?? 0);
          if (!branchId) {
            const { BranchModel } = await import("xanos/db");
            const mainBranch = await BranchModel.findOne({
              where: { organization: ctx.orgId, status: "active" },
              order: { isMain: "desc", id: "asc" },
            });
            branchId = Number(mainBranch?.id ?? 0);
          }
          if (!branchId) {
            return { ok: false, message: "No active branch found for this organization." };
          }

          let customerId: number | null = null;
          let resolvedName = customerName;
          let resolvedPhone = customerPhone;
          let resolvedAddress = address;
          try {
            const { CustomerModel } = await import("@xanos/customers/db");
            let existingCustomer: any = await CustomerModel.findOne({
              where: { organization: ctx.orgId, phone: customerPhone },
            }).catch(() => null);
            if (!existingCustomer && customerName !== "Social Customer") {
              existingCustomer = await CustomerModel.findOne({
                where: {
                  organization: ctx.orgId,
                  name: { contains: customerName, mode: "insensitive" },
                },
              }).catch(() => null);
            }
            if (existingCustomer?.id) {
              customerId = Number(existingCustomer.id);
              resolvedName = String(existingCustomer.name ?? customerName).trim() || customerName;
              resolvedPhone = String(existingCustomer.phone ?? customerPhone).trim() || customerPhone;
              if (
                (address && !existingCustomer.address) ||
                (customerPhone && !existingCustomer.phone)
              ) {
                await CustomerModel.update({
                  where: { id: customerId },
                  data: {
                    ...(address && !existingCustomer.address ? { address } : {}),
                    ...(customerPhone && !existingCustomer.phone
                      ? { phone: customerPhone }
                      : {}),
                  },
                }).catch(() => {});
              } else if (!address && existingCustomer.address) {
                resolvedAddress = String(existingCustomer.address);
              }
            } else {
              const createdCustomer: any = await CustomerModel.create({
                data: {
                  organization: ctx.orgId,
                  branch: branchId,
                  name: customerName,
                  phone: customerPhone,
                  address: address || null,
                  status: "active",
                },
              });
              const cRow = Array.isArray(createdCustomer)
                ? createdCustomer[0]
                : createdCustomer;
              customerId = Number(cRow?.id ?? 0) || null;
            }
          } catch {
            // customers app may not be installed for this org — safe to continue with order only
          }

          const rateCheck = await checkOrderRateLimit({
            orgId: ctx.orgId,
            customerId,
            customerPhone: resolvedPhone,
          });
          if (rateCheck.isLimited) {
            return {
              ok: false,
              message: `Order rate limit reached: this customer has already placed ${rateCheck.count} order(s) within the last ${rateCheck.windowMinutes} minute(s) (limit: ${rateCheck.maxOrders}). Ask them to wait before placing another order.`,
            };
          }

          const dupCheck = await checkDuplicateOrder({
            orgId: ctx.orgId,
            customerId,
            customerPhone: resolvedPhone,
            productNames: [productName],
          });
          if (dupCheck.isDuplicate && dupCheck.action === "block") {
            return {
              ok: false,
              message: `Duplicate order blocked: matches recent order ${dupCheck.matchedOrderNumber ?? ""} within ${dupCheck.windowMinutes} minute(s). Do not create another duplicate order.`,
            };
          }

          const created: any = await OrderModel.create({
            data: {
              organization: ctx.orgId,
              branch: branchId,
              customer: customerId,
              orderNumber,
              source,
              customerName: resolvedName,
              customerPhone: resolvedPhone,
              subtotal: lineTotal,
              shippingFee: 0,
              grandTotal: lineTotal,
              paidAmount: 0,
              dueAmount: lineTotal,
              paymentStatus: "unpaid",
              paymentMethod,
              status: "pending",
              itemsCount: 1,
              note: `Delivery Address: ${resolvedAddress}`,
            },
          });
          const orderRow = Array.isArray(created) ? created[0] : created;

          await OrderItemModel.create({
            data: {
              organization: ctx.orgId,
              order: orderRow.id,
              productName,
              variantTitle,
              quantity,
              unitPrice,
              lineTotal,
            },
          });

          if (customerId) {
            try {
              const { CustomerModel } = await import("@xanos/customers/db");
              const cRow: any = await CustomerModel.findOne({
                where: { id: customerId, organization: ctx.orgId },
                select: { ordersCount: true, totalSpent: true },
              });
              if (cRow) {
                await CustomerModel.update({
                  where: { id: customerId },
                  data: {
                    ordersCount: Number(cRow.ordersCount ?? 0) + 1,
                    totalSpent: Number(
                      (Number(cRow.totalSpent ?? 0) + lineTotal).toFixed(2),
                    ),
                    lastOrderAt: new Date(),
                  },
                });
              }
            } catch {
              // ignore customer stats update failure
            }
          }

          return {
            ok: true,
            message: dupCheck.isDuplicate
              ? `Order ${orderNumber} created (pending, total ${lineTotal}, ${paymentMethod.toUpperCase()}) — flagged as possible duplicate of ${dupCheck.matchedOrderNumber ?? "a recent order"}.`
              : `Order ${orderNumber} created (pending, total ${lineTotal}, ${paymentMethod.toUpperCase()}).`,
            data: {
              id: orderRow.id,
              orderNumber,
              customerId,
              status: "pending",
              customerName: resolvedName,
              customerPhone: resolvedPhone,
              address: resolvedAddress,
              productName,
              variantTitle,
              quantity,
              grandTotal: lineTotal,
              paymentMethod,
            },
          };
        },
      },
    ],
  },
};

export default config;
