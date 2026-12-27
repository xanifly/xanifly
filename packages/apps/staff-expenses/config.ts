import { Plus, ReceiptText } from "lucide-react";
import type { AppConfig } from "xanos";
import { staffExpensesDrawers } from "./drawers";
import { staffExpensesPermission } from "./permission";
import { HrmExpenseClaimModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "staff-expenses",
  name: "Staff Expenses",
  description: "Employee expense claims, approvals & reimbursements synced with Finance.",
  icon: ReceiptText,
  color: "#f43f5e",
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
  order: 94,
  onUninstall: {
    message: "Uninstalling Staff Expenses will delete expense claim records.",
    callback() {},
  },
  permissions: staffExpensesPermission,
  drawers: staffExpensesDrawers,
  contextMenu: [
    { label: "New Claim", icon: Plus, drawer: "staff-expenses:claim", permission: "manage" },
  ],
  ai: {
    models: { HrmExpenseClaimModel },
    navigate: [
      { name: "staff_expenses_list", url: "/staff-expenses", description: "Staff expense claims" },
    ],
    actions: [
      { name: "create_expense_claim", description: "Open the Expense Claim drawer.", drawer: "staff-expenses:claim" },
    ],
  },
};

export default config;
