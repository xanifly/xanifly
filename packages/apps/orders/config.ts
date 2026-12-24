import { BarChart3, Plus, ShoppingBag } from "lucide-react";
import type { AppConfig } from "xanos";
import { getDhakaDayRange, getDhakaMonthRange } from "@/ai/dateContext";
import { OrdersDocs } from "./docs";
import { orderDrawers } from "./drawers";
import { ordersPermission } from "./permission";
import { orderWidgets } from "./widgets";
import { OrderItemModel, OrderModel } from "./db";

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
    ],
    actions: [
      {
        name: "create_order",
        description: "Open the New Order creation drawer to create a sales order.",
        drawer: "orders:create",
        parameters: {
          type: "object",
          properties: {
            customer_id: { type: "number", description: "Customer ID" },
            customer_name: { type: "string", description: "Customer name" },
            notes: { type: "string", description: "Optional order notes" },
          },
        },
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
      {
        name: "confirm_order",
        description:
          "Confirm a pending/on-hold order directly in the database (asks user confirmation first). Pass order_id or order_number.",
        requiresConfirmation: true,
        parameters: {
          type: "object",
          properties: {
            order_id: { type: "number", description: "Numeric order ID" },
            order_number: { type: "string", description: "Order number e.g. ORD-1001" },
          },
        },
        async execute(args, ctx) {
          const id = Number(args.order_id ?? 0);
          const orderNumber = String(args.order_number ?? "").trim();
          const where: Record<string, any> = { organization: ctx.orgId };
          if (id > 0) where.id = id;
          else if (orderNumber) where.orderNumber = orderNumber;
          else return { ok: false, message: "Please provide order_id or order_number." };

          const rows = await OrderModel.find({ where, limit: { take: 1, skip: 0 } });
          const order = rows?.[0];
          if (!order) {
            return { ok: false, message: "Order not found." };
          }
          if (order.status === "cancelled" || order.status === "delivered") {
            return {
              ok: false,
              message: `Order ${order.orderNumber} is already ${order.status} and cannot be confirmed.`,
            };
          }
          await OrderModel.update({
            where: { id: order.id },
            data: { status: "confirmed" },
          });
          return {
            ok: true,
            message: `Order ${order.orderNumber} confirmed.`,
            data: { id: order.id, orderNumber: order.orderNumber, status: "confirmed" },
          };
        },
      },
      {
        name: "cancel_order",
        description:
          "Cancel an order directly in the database (asks user confirmation first). Pass order_id or order_number.",
        requiresConfirmation: true,
        parameters: {
          type: "object",
          properties: {
            order_id: { type: "number", description: "Numeric order ID" },
            order_number: { type: "string", description: "Order number e.g. ORD-1001" },
          },
        },
        async execute(args, ctx) {
          const id = Number(args.order_id ?? 0);
          const orderNumber = String(args.order_number ?? "").trim();
          const where: Record<string, any> = { organization: ctx.orgId };
          if (id > 0) where.id = id;
          else if (orderNumber) where.orderNumber = orderNumber;
          else return { ok: false, message: "Please provide order_id or order_number." };

          const rows = await OrderModel.find({ where, limit: { take: 1, skip: 0 } });
          const order = rows?.[0];
          if (!order) {
            return { ok: false, message: "Order not found." };
          }
          if (order.status === "delivered" || order.status === "returned") {
            return {
              ok: false,
              message: `Order ${order.orderNumber} is already ${order.status} and cannot be cancelled.`,
            };
          }
          await OrderModel.update({
            where: { id: order.id },
            data: { status: "cancelled" },
          });
          return {
            ok: true,
            message: `Order ${order.orderNumber} cancelled.`,
            data: { id: order.id, orderNumber: order.orderNumber, status: "cancelled" },
          };
        },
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
          const orgWhere = { organization: ctx.orgId };
          const validStatus = { notIn: ["cancelled", "returned"] as const };
          const today = getDhakaDayRange(0);
          const yesterday = getDhakaDayRange(-1);
          const month = getDhakaMonthRange();

          const [
            totalOrders,
            pendingCount,
            confirmedCount,
            processingCount,
            shippedCount,
            deliveredCount,
            cancelledCount,
            returnedCount,
            todayCount,
            todaySales,
            yesterdayCount,
            yesterdaySales,
            monthCount,
            monthSales,
            allTimeSales,
            allTimeDue,
          ] = await Promise.all([
            OrderModel.count(orgWhere),
            OrderModel.count({ ...orgWhere, status: "pending" }),
            OrderModel.count({ ...orgWhere, status: "confirmed" }),
            OrderModel.count({ ...orgWhere, status: "processing" }),
            OrderModel.count({ ...orgWhere, status: "shipped" }),
            OrderModel.count({ ...orgWhere, status: "delivered" }),
            OrderModel.count({ ...orgWhere, status: "cancelled" }),
            OrderModel.count({ ...orgWhere, status: "returned" }),
            OrderModel.count({ ...orgWhere, status: validStatus, createdAt: { between: [today.start, today.end] } }),
            OrderModel.sum("grandTotal", { ...orgWhere, status: validStatus, createdAt: { between: [today.start, today.end] } }),
            OrderModel.count({ ...orgWhere, status: validStatus, createdAt: { between: [yesterday.start, yesterday.end] } }),
            OrderModel.sum("grandTotal", { ...orgWhere, status: validStatus, createdAt: { between: [yesterday.start, yesterday.end] } }),
            OrderModel.count({ ...orgWhere, status: validStatus, createdAt: { between: [month.start, month.end] } }),
            OrderModel.sum("grandTotal", { ...orgWhere, status: validStatus, createdAt: { between: [month.start, month.end] } }),
            OrderModel.sum("grandTotal", { ...orgWhere, status: validStatus }),
            OrderModel.sum("dueAmount", { ...orgWhere, status: validStatus }),
          ]);

          const data = {
            today: { date: today.ymd, orders: Number(todayCount ?? 0), sales: Number(todaySales ?? 0) },
            yesterday: { date: yesterday.ymd, orders: Number(yesterdayCount ?? 0), sales: Number(yesterdaySales ?? 0) },
            thisMonth: { month: month.ym, orders: Number(monthCount ?? 0), sales: Number(monthSales ?? 0) },
            allTime: { totalOrders: Number(totalOrders ?? 0), sales: Number(allTimeSales ?? 0), due: Number(allTimeDue ?? 0) },
            byStatus: {
              pending: Number(pendingCount ?? 0),
              confirmed: Number(confirmedCount ?? 0),
              processing: Number(processingCount ?? 0),
              shipped: Number(shippedCount ?? 0),
              delivered: Number(deliveredCount ?? 0),
              cancelled: Number(cancelledCount ?? 0),
              returned: Number(returnedCount ?? 0),
            },
          };

          return {
            ok: true,
            message: `Today: ${data.today.orders} orders (${data.today.sales}), Pending: ${data.byStatus.pending}, This month: ${data.thisMonth.sales}.`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
