import { CalendarCheck, Plus, UserCheck, Users } from "lucide-react";
import type { AppConfig } from "xanos";
import { HrmDocs } from "./docs";
import { hrmDrawers } from "./drawers";
import { hrmPermission } from "./permission";

const config: AppConfig = {
  type: "app",
  id: "hrm",
  name: "HRM",
  description: "Staff directory, daily attendance tracking, and monthly payroll.",
  icon: UserCheck,
  color: "#ec4899",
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
  order: 90,
  appdocs: HrmDocs,
  onUninstall: {
    message:
      "Uninstalling HRM will permanently delete all employee records, attendance logs, and payroll history.",
    callback() {},
  },
  permissions: hrmPermission,
  drawers: hrmDrawers,
  contextMenu: [
    {
      label: "Add Employee",
      icon: Plus,
      drawer: "hrm:employee",
      permission: "manage",
    },
    {
      label: "Employees",
      icon: Users,
      href: "/employees",
      permission: "view",
    },
    {
      label: "Mark Attendance",
      icon: CalendarCheck,
      href: "/attendance",
      permission: "view",
    },
  ],
};

export default config;
