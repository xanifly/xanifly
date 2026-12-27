import { Banknote, Layers } from "lucide-react";
import type { AppConfig } from "xanos";
import { payrollDrawers } from "./drawers";
import { payrollPermission } from "./permission";
import { HrmPayrollModel, HrmSalaryStructureModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "payroll",
  name: "Payroll",
  description: "Monthly payroll runs, salary structures & payslips synced with Finance.",
  icon: Banknote,
  color: "#10b981",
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
  order: 93,
  onUninstall: {
    message: "Uninstalling Payroll will delete payroll runs and salary structures.",
    callback() {},
  },
  permissions: payrollPermission,
  drawers: payrollDrawers,
  contextMenu: [
    { label: "Payroll Runs", icon: Banknote, href: "/", permission: "view" },
    { label: "Salary Structures", icon: Layers, href: "/salary-structures", permission: "view" },
  ],
  ai: {
    models: { HrmPayrollModel, HrmSalaryStructureModel },
    navigate: [
      { name: "payroll_list", url: "/payroll", description: "Monthly payroll runs" },
      { name: "payroll_structures", url: "/payroll/salary-structures", description: "Salary structures" },
    ],
  },
};

export default config;
