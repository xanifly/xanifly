import { Plus, UserPlus } from "lucide-react";
import type { AppConfig } from "xanos";
import { staffHiringDrawers } from "./drawers";
import { staffHiringPermission } from "./permission";
import { HrmApplicantModel, HrmJobModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "staff-hiring",
  name: "Staff Hiring",
  description: "Job openings, applicant tracking & hiring pipeline.",
  icon: UserPlus,
  color: "#06b6d4",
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
  order: 96,
  onUninstall: {
    message: "Uninstalling Staff Hiring will delete job posts and applicant records.",
    callback() {},
  },
  permissions: staffHiringPermission,
  drawers: staffHiringDrawers,
  contextMenu: [
    { label: "New Job", icon: Plus, drawer: "staff-hiring:job", permission: "manage" },
  ],
  ai: {
    models: { HrmJobModel, HrmApplicantModel },
    navigate: [
      { name: "staff_hiring_list", url: "/staff-hiring", description: "Jobs and applicants" },
    ],
  },
};

export default config;
