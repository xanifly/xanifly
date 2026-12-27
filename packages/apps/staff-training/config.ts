import { GraduationCap, Plus } from "lucide-react";
import type { AppConfig } from "xanos";
import { staffTrainingDrawers } from "./drawers";
import { staffTrainingPermission } from "./permission";
import { HrmTrainingModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "staff-training",
  name: "Staff Training",
  description: "Training programs, courses & staff skill development.",
  icon: GraduationCap,
  color: "#14b8a6",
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
  order: 97,
  onUninstall: {
    message: "Uninstalling Staff Training will delete training records.",
    callback() {},
  },
  permissions: staffTrainingPermission,
  drawers: staffTrainingDrawers,
  contextMenu: [
    { label: "New Training", icon: Plus, drawer: "staff-training:training", permission: "manage" },
  ],
  ai: {
    models: { HrmTrainingModel },
    navigate: [
      { name: "staff_training_list", url: "/staff-training", description: "Staff training programs" },
    ],
  },
};

export default config;
