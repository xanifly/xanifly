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
          const todayStart = today.start.getTime();
          const todayEnd = today.end.getTime();
          const shifts = (await PosShiftModel.find({
            where: { organization: ctx.orgId },
            select: {
              status: true,
              openedAt: true,
              totalSales: true,
              cashSales: true,
              cardSales: true,
              mobileSales: true,
              dueSales: true,
              salesCount: true,
            },
          })) as Array<{
            status?: string;
            openedAt?: string | Date;
            totalSales?: number;
            cashSales?: number;
            cardSales?: number;
            mobileSales?: number;
            dueSales?: number;
            salesCount?: number;
          }>;

          let openShifts = 0;
          let todaySales = 0;
          let cashSales = 0;
          let cardSales = 0;
          let mobileSales = 0;
          let dueSales = 0;
          let salesCount = 0;

          for (const s of shifts ?? []) {
            if (s.status === "open") openShifts += 1;
            const ts = s.openedAt ? new Date(s.openedAt).getTime() : 0;
            if (Number.isFinite(ts) && ts >= todayStart && ts <= todayEnd) {
              todaySales += Number(s.totalSales ?? 0);
              cashSales += Number(s.cashSales ?? 0);
              cardSales += Number(s.cardSales ?? 0);
              mobileSales += Number(s.mobileSales ?? 0);
              dueSales += Number(s.dueSales ?? 0);
              salesCount += Number(s.salesCount ?? 0);
            }
          }

          const data = {
            date: today.ymd,
            openShifts,
            salesCount,
            totalSales: todaySales,
            breakdown: {
              cash: cashSales,
              card: cardSales,
              mobile: mobileSales,
              due: dueSales,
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
