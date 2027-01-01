import { Users } from "lucide-react";
import type { AppConfig } from "xanos";
import { OrganizationTeamModel } from "xanos/db";
import { employeesDrawers } from "./drawers";
import { employeesPermission } from "./permission";
import { employeesWidgets } from "./widgets";
import {
  EmployeeApplicantModel,
  EmployeeDocumentModel,
  EmployeeExpenseClaimModel,
  EmployeeJobModel,
  EmployeeLeaveModel,
  EmployeePayrollModel,
  EmployeeSalaryStructureModel,
  EmployeeTrainingModel,
} from "./db";

async function loadActiveEmployeeTargets(orgId: number, search?: string) {
  const q = search?.trim() ?? "";
  const rows = (await OrganizationTeamModel.find({
    where: {
      organization: orgId,
      ...(q
        ? {
            OR: [{ name: { contains: q } }, { email: { contains: q } }],
          }
        : {}),
    },
    select: { id: true, name: true, email: true, avatar: true, status: true },
    order: { name: "asc" },
    limit: { take: 50 },
  }).catch(() => [])) as any[];
  return (rows ?? [])
    .filter((r) => r.status !== "inactive" && r.status !== "terminated")
    .map((r) => ({
      id: Number(r.id),
      name: String(r.name ?? `Employee #${r.id}`),
      subtitle: typeof r.email === "string" && r.email.trim() ? r.email.trim() : null,
      image: typeof r.avatar === "string" && r.avatar.trim() ? r.avatar.trim() : null,
    }));
}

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
  widgets: employeesWidgets,
  contextMenu: [{ label: "Employees", icon: Users, href: "/", permission: "view" }],
  apps: {
    reviews: {
      entityType: "employee",
      label: "Employee",
      sidebar: {
        label: "Employees",
        icon: Users,
        description: "Employee performance reviews & reviews",
      },
      defaultCriteria: ["Quality", "Communication", "Punctuality"],
      loadTargets: ({
        orgId,
        search,
      }: {
        orgId: number;
        search?: string;
      }) => loadActiveEmployeeTargets(orgId, search),
      async loadRaters({
        orgId,
        search,
      }: {
        orgId: number;
        search?: string;
      }) {
        const q = search?.trim() ?? "";
        const rows = (await OrganizationTeamModel.find({
          where: {
            organization: orgId,
            ...(q
              ? {
                  OR: [{ name: { contains: q } }, { email: { contains: q } }],
                }
              : {}),
          },
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
            status: true,
            member: { id: true, user: true },
          },
          order: { name: "asc" },
          limit: { take: 50 },
        }).catch(() => [])) as any[];
        return (rows ?? [])
          .filter((r) => r.status !== "inactive" && r.status !== "terminated")
          .map((r) => {
            const rawUser = r.member?.user;
            const uid =
              typeof rawUser === "number"
                ? rawUser
                : Number(rawUser?.id ?? 0);
            return {
              id: Number(r.id),
              name: String(r.name ?? `Employee #${r.id}`),
              subtitle:
                typeof r.email === "string" && r.email.trim()
                  ? r.email.trim()
                  : null,
              image:
                typeof r.avatar === "string" && r.avatar.trim()
                  ? r.avatar.trim()
                  : null,
              userId: uid > 0 ? uid : null,
            };
          });
      },
    },
    tasks: {
      entityType: "employee",
      label: "Employee",
      sidebar: {
        label: "Employee Tasks",
        icon: Users,
        description: "Tasks linked to employees and HR workflows",
      },
      showInAll: true,
      groups: [
        { key: "onboarding", label: "Onboarding", color: "emerald" },
        { key: "offboarding", label: "Offboarding", color: "rose" },
      ],
    },
  },
  ai: {
    models: {
      EmployeeDocumentModel,
      EmployeeLeaveModel,
      EmployeePayrollModel,
      EmployeeSalaryStructureModel,
      EmployeeExpenseClaimModel,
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
