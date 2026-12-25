import { CalendarCheck, Plus, UserCheck, Users } from "lucide-react";
import type { AppConfig } from "xanos";
import { HrmDocs } from "./docs";
import { hrmDrawers } from "./drawers";
import { hrmPermission } from "./permission";
import {
  HrmApplicantModel,
  HrmAttendanceModel,
  HrmDepartmentModel,
  HrmDesignationModel,
  HrmDocumentModel,
  HrmEmployeeModel,
  HrmExpenseClaimModel,
  HrmJobModel,
  HrmLeaveModel,
  HrmLifecycleTaskModel,
  HrmPayrollModel,
  HrmPerformanceModel,
  HrmSalaryStructureModel,
  HrmShiftModel,
  HrmTrainingModel,
} from "./db";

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
  ai: {
    models: {
      HrmEmployeeModel,
      HrmAttendanceModel,
      HrmPayrollModel,
      HrmDepartmentModel,
      HrmDesignationModel,
      HrmShiftModel,
      HrmLeaveModel,
      HrmSalaryStructureModel,
      HrmExpenseClaimModel,
      HrmDocumentModel,
      HrmLifecycleTaskModel,
      HrmJobModel,
      HrmApplicantModel,
      HrmPerformanceModel,
      HrmTrainingModel,
    },
    navigate: [
      { name: "hrm_overview", url: "/hrm", description: "HRM overview dashboard" },
      { name: "hrm_analytics", url: "/hrm/analytics", description: "HR analytics" },
      { name: "hrm_attendance", url: "/hrm/attendance", description: "Daily staff attendance" },
      { name: "hrm_departments", url: "/hrm/departments", description: "Departments directory" },
      { name: "hrm_designations", url: "/hrm/designations", description: "Job designations" },
      { name: "hrm_documents", url: "/hrm/documents", description: "Employee documents" },
      { name: "hrm_employees", url: "/hrm/employees", description: "All employees directory" },
      { name: "hrm_expenses", url: "/hrm/expenses", description: "Employee expense claims" },
      { name: "hrm_leaves", url: "/hrm/leaves", description: "Leave requests and balances" },
      { name: "hrm_lifecycle", url: "/hrm/lifecycle", description: "Onboarding and offboarding lifecycle tasks" },
      { name: "hrm_org_chart", url: "/hrm/org-chart", description: "Organization hierarchy chart" },
      { name: "hrm_payroll", url: "/hrm/payroll", description: "Monthly payroll runs" },
      { name: "hrm_performance", url: "/hrm/performance", description: "Employee performance reviews" },
      { name: "hrm_recruitment", url: "/hrm/recruitment", description: "Jobs and applicants recruitment" },
      { name: "hrm_salary_structures", url: "/hrm/salary-structures", description: "Salary structures" },
      { name: "hrm_self_service", url: "/hrm/self-service", description: "Employee self-service portal" },
      { name: "hrm_shifts", url: "/hrm/shifts", description: "Work shifts" },
      { name: "hrm_training", url: "/hrm/training", description: "Training programs" },
    ],
    actions: [
      { name: "create_employee", description: "Open the Add Employee drawer.", drawer: "hrm:employee" },
      { name: "create_department", description: "Open the Add Department drawer.", drawer: "hrm:department" },
      { name: "create_designation", description: "Open the Add Designation drawer.", drawer: "hrm:designation" },
      { name: "create_shift", description: "Open the Add Shift drawer.", drawer: "hrm:shift" },
      { name: "create_leave", description: "Open the Leave Request drawer.", drawer: "hrm:leave" },
      { name: "create_salary_structure", description: "Open the Salary Structure drawer.", drawer: "hrm:salary_structure" },
      { name: "create_expense_claim", description: "Open the Expense Claim drawer.", drawer: "hrm:expense_claim" },
      { name: "create_hrm_document", description: "Open the Employee Document drawer.", drawer: "hrm:document" },
      { name: "create_lifecycle_task", description: "Open the Lifecycle Task drawer.", drawer: "hrm:lifecycle_task" },
      { name: "create_job", description: "Open the Job Posting drawer.", drawer: "hrm:job" },
      { name: "create_applicant", description: "Open the Applicant drawer.", drawer: "hrm:applicant" },
      { name: "create_performance", description: "Open the Performance Review drawer.", drawer: "hrm:performance" },
      { name: "create_training", description: "Open the Training Program drawer.", drawer: "hrm:training" },
    ],
    system: [
      {
        title: "HR & Team Summary",
        scope: "workspace",
        prompt: `
- Prefer \`hrm.summary\` for headcount, employees on leave, and pending leave requests.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "hrm.summary",
        description:
          "Get organization HR summary: active employees, employees on leave, and pending leave requests.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const orgWhere = { organization: ctx.orgId };
          const [activeEmployees, onLeaveCount, pendingLeaves] = await Promise.all([
            HrmEmployeeModel.count({ ...orgWhere, status: "active" }),
            HrmEmployeeModel.count({ ...orgWhere, status: "on_leave" }),
            HrmLeaveModel.count({ ...orgWhere, status: "pending" }),
          ]);
          const data = {
            activeEmployees: Number(activeEmployees ?? 0),
            onLeave: Number(onLeaveCount ?? 0),
            pendingLeaves: Number(pendingLeaves ?? 0),
          };
          return {
            ok: true,
            message: `Active staff: ${data.activeEmployees}, On leave: ${data.onLeave}, Pending leaves: ${data.pendingLeaves}.`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
