import { BarChart3 } from "lucide-react";
import type { AppConfig } from "@/types/app";

const config: AppConfig = {
  id: "reports",
  name: "Reports",
  description: "Cross-branch sales, margin, and performance analytics.",
  icon: BarChart3,
  color: "#22c55e",
  audience: "organization",
  businessTypes: [
    "retail_store",
    "wholesale",
    "ecommerce",
    "restaurant",
    "salon_spa",
    "agency",
    "pharmacy",
    "clinic",
    "education",
    "manufacturing",
    "logistics",
    "other",
  ],
  order: 90,
  showInDock: true,
  onUninstall: {
    message:
      "Uninstalling Reports will permanently delete saved custom report views and scheduled exports.",
    tables: ["saved_reports", "report_schedules"],
  },
  permissions: [
    {
      key: "reports:view",
      label: "View reports",
      description: "Access sales, expense, and inventory analytics.",
    },
    {
      key: "reports:export",
      label: "Export reports",
      description: "Download CSV or PDF summaries across branches.",
    },
  ],
};

export default config;
