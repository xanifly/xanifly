import { ScanBarcode } from "lucide-react";
import type { AppConfig } from "xanos";
import { getDhakaDayRange } from "@/workspace-ai/dateContext";
import { PosDocs } from "./docs";
import { posPermission } from "./permission";
import { PosShiftModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "pos",
  name: "Point of Sale",
  description: "Fast counter checkout, receipts, and cash register shifts.",
  icon: ScanBarcode,
  color: "#6366f1",
  category: "sales",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "food_beverage",
    "health_beauty",
  ],
  order: 30,
  appdocs: PosDocs,
  onUninstall: {
    message:
      "Uninstalling Point of Sale will permanently delete register sessions, counter receipts, and shift logs.",
    callback() {},
  },
  permissions: posPermission,
  ai: {
    models: {
      PosShiftModel,
    },
    navigate: [
      { name: "pos_register", url: "/pos", description: "Point of Sale counter checkout register" },
      { name: "pos_sales", url: "/pos/sales", description: "POS counter sales receipts" },
      { name: "pos_shifts", url: "/pos/shifts", description: "Cash register shifts" },
      { name: "pos_reports", url: "/pos/reports", description: "POS sales reports" },
    ],
    system: [
      {
        title: "POS Shift & Sales Reporting",
        scope: "workspace",
        prompt: `
- Prefer \`pos.daily_summary\` for today's POS counter sales, open shifts, and cash/card/mobile breakdown.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "pos.daily_summary",
        description:
          "Get today's POS counter sales summary and open register shifts (cash, card, mobile, due breakdown).",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const today = getDhakaDayRange(0);
          const orgWhere = { organization: ctx.orgId };
          const [openShifts, todaySales, cashSales, cardSales, mobileSales, dueSales, salesCount] =
            await Promise.all([
              PosShiftModel.count({ ...orgWhere, status: "open" }),
              PosShiftModel.sum("totalSales", { ...orgWhere, openedAt: { between: [today.start, today.end] } }),
              PosShiftModel.sum("cashSales", { ...orgWhere, openedAt: { between: [today.start, today.end] } }),
              PosShiftModel.sum("cardSales", { ...orgWhere, openedAt: { between: [today.start, today.end] } }),
              PosShiftModel.sum("mobileSales", { ...orgWhere, openedAt: { between: [today.start, today.end] } }),
              PosShiftModel.sum("dueSales", { ...orgWhere, openedAt: { between: [today.start, today.end] } }),
              PosShiftModel.sum("salesCount", { ...orgWhere, openedAt: { between: [today.start, today.end] } }),
            ]);
          const data = {
            date: today.ymd,
            openShifts: Number(openShifts ?? 0),
            salesCount: Number(salesCount ?? 0),
            totalSales: Number(todaySales ?? 0),
            breakdown: {
              cash: Number(cashSales ?? 0),
              card: Number(cardSales ?? 0),
              mobile: Number(mobileSales ?? 0),
              due: Number(dueSales ?? 0),
            },
          };
          return {
            ok: true,
            message: `POS today: ${data.salesCount} sale(s) (${data.totalSales}), Open shifts: ${data.openShifts}.`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
