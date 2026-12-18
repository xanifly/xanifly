import { BarChart3 } from "lucide-react";
import type { AppConfig } from "xanos";
import { ReportsDocs } from "./docs";

const config: AppConfig = {
  type: "app",
  id: "reports",
  name: "Reports",
  description: "Cross-branch sales, margin, and performance analytics.",
  icon: BarChart3,
  color: "#22c55e",
  category: "analytics",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "health_beauty",
    "travel_hospitality",
    "professional_services",
    "education_training",
    "manufacturing_production",
    "construction_real_estate",
    "transportation_logistics",
    "agriculture_farming",
    "other",
  ],
  order: 90,
  appdocs: ReportsDocs,
  onUninstall: {
    message:
      "Uninstalling Reports will permanently delete saved custom report views and scheduled exports.",
    callback() {},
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
