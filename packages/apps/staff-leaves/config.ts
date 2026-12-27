import { CalendarOff, Plus } from "lucide-react";
import type { AppConfig } from "xanos";
import { staffLeavesDrawers } from "./drawers";
import { staffLeavesPermission } from "./permission";
import { HrmLeaveModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "staff-leaves",
  name: "Staff Leaves",
  description: "Leave requests, approvals & time-off history.",
  icon: CalendarOff,
  color: "#f59e0b",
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
  order: 92,
  onUninstall: {
    message: "Uninstalling Staff Leaves will delete leave request records.",
    callback() {},
  },
  permissions: staffLeavesPermission,
  drawers: staffLeavesDrawers,
  contextMenu: [
    { label: "New Leave Request", icon: Plus, drawer: "staff-leaves:leave", permission: "manage" },
  ],
  ai: {
    models: { HrmLeaveModel },
    navigate: [
      { name: "staff_leaves_list", url: "/staff-leaves", description: "Staff leave requests" },
    ],
    actions: [
      { name: "create_leave", description: "Open the Leave Request drawer.", drawer: "staff-leaves:leave" },
    ],
  },
};

export default config;
