import { ScanBarcode } from "lucide-react";
import type { AppConfig } from "xanos";
import { PosDocs } from "./docs";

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
  permissions: [
    {
      key: "pos:view",
      label: "Access POS",
      description: "Open counter register and view current shift sales.",
    },
    {
      key: "pos:create",
      label: "Process sales",
      description: "Create counter checkout bills and issue customer receipts.",
    },
  ],
};

export default config;
