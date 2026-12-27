import { Award, Plus } from "lucide-react";
import type { AppConfig } from "xanos";
import { staffPerformanceDrawers } from "./drawers";
import { staffPerformancePermission } from "./permission";
import { HrmPerformanceModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "staff-performance",
  name: "Staff Performance",
  description: "Staff KPI ratings, reviews & performance feedback.",
  icon: Award,
  color: "#8b5cf6",
  category: "hr",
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
  order: 95,
  onUninstall: {
    message: "Uninstalling Staff Performance will delete review records.",
    callback() {},
  },
  permissions: staffPerformancePermission,
  drawers: staffPerformanceDrawers,
  contextMenu: [
    { label: "New Review", icon: Plus, drawer: "staff-performance:performance", permission: "manage" },
  ],
  ai: {
    models: { HrmPerformanceModel },
    navigate: [
      { name: "staff_performance_list", url: "/staff-performance", description: "Staff performance reviews" },
    ],
  },
};

export default config;
