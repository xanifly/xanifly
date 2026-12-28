import { Permission } from "xanos/permissions";

export const employeesPermission = new Permission({
  app: "employees",
  audience: "organization",
  permissions: [
    { key: "view", label: "View Employees", description: "View employee directory, departments, designations & org chart." },
    { key: "manage", label: "Manage Employees", description: "Add/edit employees, departments, designations, documents & onboarding." },
    { key: "leaves", label: "Staff Leaves", description: "Review, approve & manage employee leave requests." },
    { key: "payroll", label: "Payroll & Salaries", description: "View & manage salary structures, payroll runs & payslips." },
    { key: "expenses", label: "Expense Claims", description: "Approve & reimburse employee expense claims." },
    { key: "reviews", label: "Performance Reviews", description: "Create & manage staff KPI ratings and reviews." },
    { key: "training", label: "Staff Training", description: "Manage staff training programs." },
    { key: "hiring", label: "Jobs & Hiring", description: "Post job openings and manage applicants." },
    { key: "delete", label: "Delete Records", description: "Delete employee and staff records." },
  ] as const,
});
