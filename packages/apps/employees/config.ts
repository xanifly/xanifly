import { Plus, Users } from "lucide-react";
import type { AppConfig } from "xanos";
import { employeesDrawers } from "./drawers";
import { employeesPermission } from "./permission";
import {
  HrmDepartmentModel,
  HrmDesignationModel,
  HrmDocumentModel,
  HrmEmployeeModel,
  HrmLifecycleTaskModel,
} from "./db";

const config: AppConfig = {
  type: "app",
  id: "employees",
  name: "Employees",
  description: "Staff directory, departments, designations, org chart, documents & onboarding.",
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
      "Uninstalling Employees will permanently delete all employee profiles, departments, designations, and documents.",
    callback() {},
  },
  permissions: employeesPermission,
  drawers: employeesDrawers,
  contextMenu: [
    {
      label: "Add Employee",
      icon: Plus,
      drawer: "employees:employee",
      permission: "manage",
    },
    {
      label: "Employees",
      icon: Users,
      href: "/",
      permission: "view",
    },
  ],
  ai: {
    models: {
      HrmEmployeeModel,
      HrmDepartmentModel,
      HrmDesignationModel,
      HrmDocumentModel,
      HrmLifecycleTaskModel,
    },
    navigate: [
      { name: "employees_list", url: "/employees", description: "All employees directory" },
      { name: "employees_departments", url: "/employees/departments", description: "Departments directory" },
      { name: "employees_designations", url: "/employees/designations", description: "Job designations" },
      { name: "employees_org_chart", url: "/employees/org-chart", description: "Organization chart" },
      { name: "employees_documents", url: "/employees/documents", description: "Employee documents" },
      { name: "employees_lifecycle", url: "/employees/lifecycle", description: "Onboarding & offboarding tasks" },
    ],
    actions: [
      { name: "create_employee", description: "Open the Add Employee drawer.", drawer: "employees:employee" },
      { name: "create_department", description: "Open the Add Department drawer.", drawer: "employees:department" },
      { name: "create_designation", description: "Open the Add Designation drawer.", drawer: "employees:designation" },
    ],
  },
};

export default config;
