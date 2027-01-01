import { Permission } from "xanos/permissions";

export const employeesPermission = new Permission({
  app: "employees",
  audience: "organization",
  permissions: [
    { key: "view", label: "View Employees", description: "View employee directory, departments, designations, org chart & onboarding." },
    { key: "manage", label: "Manage Employees", description: "Add/edit employees, departments, designations & onboarding checklists." },
    { key: "documents", label: "Employee Documents", description: "View and manage sensitive employee contracts, ID cards & certificates." },
    { key: "leaves", label: "Staff Leaves", description: "Review, approve & manage employee leave requests." },
    { key: "payroll", label: "Payroll & Salaries", description: "View & manage salary structures and generate monthly payroll runs." },
    { key: "payroll_pay", label: "Pay & Disburse Salaries", description: "Mark payroll slips as paid and record salary expenses in Finance." },
    { key: "expenses", label: "Expense Claims", description: "Approve & reimburse employee expense claims." },
    { key: "reviews", label: "Performance Reviews", description: "Create & manage staff KPI reviews and reviews." },
    { key: "training", label: "Staff Training", description: "Manage staff training programs." },
    { key: "hiring", label: "Jobs & Hiring", description: "Post job openings and manage applicants." },
    { key: "delete", label: "Delete Records", description: "Delete employee and staff records." },
  ] as const,
});
