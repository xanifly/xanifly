import { ScanBarcode } from "lucide-react";
import type { AppConfig } from "@/types/app";

const config: AppConfig = {
  id: "pos",
  name: "Point of Sale",
  description: "Fast counter checkout, receipts, and cash register shifts.",
  icon: ScanBarcode,
  color: "#6366f1",
  audience: "organization",
  businessTypes: ["retail_store", "restaurant", "salon_spa", "pharmacy"],
  order: 30,
  showInDock: true,
  onUninstall: {
    message:
      "Uninstalling Point of Sale will permanently delete register sessions, counter receipts, and shift logs.",
    tables: ["pos_shifts", "pos_sales", "pos_receipts"],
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
