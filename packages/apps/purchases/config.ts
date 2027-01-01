import { PackagePlus } from "lucide-react";
import type { AppConfig } from "xanos";
import { getDhakaMonthRange } from "@/workspace-ai/dateContext";
import { PurchasesDocs } from "./docs";
import { purchaseDrawers } from "./drawers";
import { purchasesPermission } from "./permission";
import { purchaseWidgets } from "./widgets";
import { PurchaseItemModel, PurchaseModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "purchases",
  name: "Purchases",
  description:
    "Manage supplier purchase orders, stock receiving, and payable balances.",
  icon: PackagePlus,
  color: "#6366f1",
  category: "inventory",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "health_beauty",
    "manufacturing_production",
    "construction_real_estate",
    "agriculture_farming",
  ],
  order: 35,
  appdocs: PurchasesDocs,
  onUninstall: {
    message:
      "Uninstalling Purchases will permanently delete all purchase orders and line items.",
    callback() {},
  },
  permissions: purchasesPermission,
  widgets: purchaseWidgets,
  drawers: purchaseDrawers,
  ai: {
    models: {
      PurchaseModel,
      PurchaseItemModel,
    },
    navigate: [
      { name: "purchases_overview", url: "/purchases", description: "Purchases overview" },
      { name: "purchases_list", url: "/purchases/list", description: "All supplier purchase orders" },
      { name: "purchases_reports", url: "/purchases/reports", description: "Purchase analytics and reports" },
    ],
    actions: [
      { name: "create_purchase", description: "Open the New Purchase Order creation drawer.", drawer: "purchases:create" },
      { name: "view_purchase", description: "Open the Purchase Order details drawer.", drawer: "purchases:view" },
    ],
    system: [
      {
        title: "Purchase Reporting",
        scope: "workspace",
        prompt: `
- Prefer \`purchases.summary\` for monthly purchase totals, pending orders, and unpaid supplier bills.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "purchases.summary",
        description:
          "Get exact organization-wide purchase order summary: counts by status, this month's total, all-time total, paid, and due amounts.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const month = getDhakaMonthRange();
          const monthStart = month.start.getTime();
          const monthEnd = month.end.getTime();
          const rows = (await PurchaseModel.find({
            where: { organization: ctx.orgId },
            select: {
              status: true,
              totalAmount: true,
              dueAmount: true,
              createdAt: true,
            },
          })) as Array<{
            status?: string;
            totalAmount?: number;
            dueAmount?: number;
            createdAt?: string | Date;
          }>;

          let orderedCount = 0;
          let receivedCount = 0;
          let monthTotal = 0;
          let allTotal = 0;
          let allDue = 0;

          for (const row of rows ?? []) {
            const status = String(row.status ?? "");
            if (status === "ordered") orderedCount += 1;
            if (status === "received") receivedCount += 1;
            if (status === "cancelled") continue;
            const totalAmount = Number(row.totalAmount ?? 0);
            allTotal += totalAmount;
            allDue += Number(row.dueAmount ?? 0);
            const ts = row.createdAt ? new Date(row.createdAt).getTime() : 0;
            if (Number.isFinite(ts) && ts >= monthStart && ts <= monthEnd) {
              monthTotal += totalAmount;
            }
          }

          const data = {
            total: (rows ?? []).length,
            ordered: orderedCount,
            received: receivedCount,
            thisMonth: monthTotal,
            allTimeTotal: allTotal,
            totalDue: allDue,
          };
          return {
            ok: true,
            message: `Purchases: ${data.total} (This month: ${data.thisMonth}, Due: ${data.totalDue}).`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
