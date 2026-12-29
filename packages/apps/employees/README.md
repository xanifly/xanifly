# `@xanos/employees` — HR, Payroll & Staff Management App

Organization-wide HR suite built on top of core `organization_teams` (`OrganizationTeamModel`), integrating `@xanos/finance` for salary & expense disbursements, `@xanos/tasks` for employee onboarding & offboarding checklists, and `@xanos/ratings` for employee performance ratings.

## Exports
- `@xanos/employees` / `./config` — `AppConfig`, context menu, AI models/navigation/actions
- `@xanos/employees/db` — `EmployeeDocumentModel`, `EmployeeLeaveModel`, `EmployeePayrollModel`, `EmployeeSalaryStructureModel`, `EmployeeExpenseClaimModel`, `EmployeeTrainingModel`, `EmployeeJobModel`, `EmployeeApplicantModel`
- `@xanos/employees/permission` — `employeesPermission`
- `@xanos/employees/drawers` — `employeesDrawers`
- `@xanos/employees/lib` — `loadOrgStaff`, `buildEmployeeNameMap`, `StaffMember`

## Permissions (`employeesPermission`, audience: `organization`)
- `employees:view` — View employee directory, departments, designations, org chart, and onboarding/offboarding
- `employees:manage` — Add/edit HR profiles, departments, designations, reporting lines, and onboarding/offboarding checklists
- `employees:documents` — View and manage sensitive employee contracts, ID cards, and certificates
- `employees:leaves` — Review, approve, and manage staff leave requests
- `employees:payroll` — View and manage salary structures and generate monthly payroll runs
- `employees:payroll_pay` — Mark payroll slips as paid and record salary expenses in `@xanos/finance`
- `employees:expenses` — Approve and reimburse employee expense claims
- `employees:reviews` — Create and manage staff KPI ratings and performance reviews
- `employees:training` — Manage staff training programs
- `employees:hiring` — Post job openings and manage applicants
- `employees:delete` — Delete employee and HR records

## Global Drawers (`Drawer.open`)
- `employees:employee` — HR Profile, reporting line, salary assignment, and emergency contact
- `employees:document` — Upload and track employee documents & expiry dates
- `employees:leave` — Submit or review staff leave requests
- `employees:claim` — Submit, approve, or reimburse expense claims
- `employees:salary_structure` — Create/edit reusable salary templates
- `employees:training` — Create/update staff training programs
- `employees:job` — Post or edit job openings
- `employees:applicant` — Add or update candidate applications
- Reuses `tasks:task` (`@xanos/tasks`) for Onboarding & Offboarding checklist tasks
- Reuses `ratings:rate` (`@xanos/ratings`) for Employee Performance ratings

## Routes
- `/:org/:branch/employees` — Staff directory (`organization_teams` unified view)
- `/:org/:branch/employees/org-chart` — Interactive reporting hierarchy chart
- `/:org/:branch/employees/documents` — Employee contracts, ID cards & certificates (`employees:documents`)
- `/:org/:branch/employees/lifecycle` — Onboarding & Offboarding checklists powered by `@xanos/tasks`
- `/:org/:branch/employees/leaves` — Staff leave requests (`employees:leaves`)
- `/:org/:branch/employees/payroll` — Monthly salary slips & Finance disbursement (`employees:payroll`, `employees:payroll_pay`)
- `/:org/:branch/employees/salary-structures` — Reusable salary templates (`employees:payroll`)
- `/:org/:branch/employees/expenses` — Expense claims & reimbursements (`employees:expenses`)
- `/:org/:branch/employees/performance` — KPI ratings & reviews (`employees:reviews`)
- `/:org/:branch/employees/training` — Staff training programs (`employees:training`)
- `/:org/:branch/employees/hiring` — Job openings & applicants (`employees:hiring`)

## Widgets
- `employees:headcount` — Active staff headcount and on-leave summary (`employees:view`)
- `employees:pending_leaves` — Recent pending leave requests awaiting approval (`employees:leaves`)
