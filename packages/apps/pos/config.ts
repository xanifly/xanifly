import { ScanBarcode } from "lucide-react";
import type { AppConfig } from "xanos";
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
  },
};

export default config;
