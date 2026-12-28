import { Users } from "lucide-react";
import type { AppConfig } from "xanos";
import { employeesDrawers } from "./drawers";
import { employeesPermission } from "./permission";
import {
  EmployeeApplicantModel,
  EmployeeDocumentModel,
  EmployeeExpenseClaimModel,
  EmployeeJobModel,
  EmployeeLeaveModel,
  EmployeeLifecycleTaskModel,
  EmployeePayrollModel,
  EmployeePerformanceModel,
  EmployeeSalaryStructureModel,
  EmployeeTrainingModel,
} from "./db";

const config: AppConfig = {
  type: "app",
  id: "employees",
  name: "Employees",
  description:
    "HR profiles, payroll, leaves, expenses, documents, performance, training & hiring built on top of your organization Team.",
  icon: Users,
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
  onUninstall: {
    message:
      "Uninstalling Employees will permanently delete all HR profiles, leaves, payroll & claims. Core team members remain safe.",
    callback() {},
  },
  permissions: employeesPermission,
  drawers: employeesDrawers,
  contextMenu: [{ label: "Employees", icon: Users, href: "/", permission: "view" }],
  ai: {
    models: {
      EmployeeDocumentModel,
      EmployeeLifecycleTaskModel,
      EmployeeLeaveModel,
      EmployeePayrollModel,
      EmployeeSalaryStructureModel,
      EmployeeExpenseClaimModel,
      EmployeePerformanceModel,
      EmployeeTrainingModel,
      EmployeeJobModel,
      EmployeeApplicantModel,
    },
    navigate: [
      { name: "employees_list", url: "/employees", description: "All employees directory" },
      { name: "employees_org_chart", url: "/employees/org-chart", description: "Employee reporting chart" },
      { name: "employees_documents", url: "/employees/documents", description: "Employee documents" },
      { name: "employees_lifecycle", url: "/employees/lifecycle", description: "Onboarding & offboarding tasks" },
      { name: "employees_leaves", url: "/employees/leaves", description: "Staff leave requests" },
      { name: "employees_payroll", url: "/employees/payroll", description: "Monthly payroll runs" },
      { name: "employees_salary_structures", url: "/employees/salary-structures", description: "Salary structures" },
      { name: "employees_expenses", url: "/employees/expenses", description: "Staff expense claims" },
      { name: "employees_performance", url: "/employees/performance", description: "Staff performance reviews" },
      { name: "employees_training", url: "/employees/training", description: "Staff training programs" },
      { name: "employees_hiring", url: "/employees/hiring", description: "Job openings & applicants" },
    ],
    actions: [
      { name: "create_leave", description: "Open the Leave Request drawer.", drawer: "employees:leave" },
      { name: "create_expense_claim", description: "Open the Expense Claim drawer.", drawer: "employees:claim" },
    ],
  },
};

export default config;
