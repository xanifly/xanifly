# `@xanos/hrm` — HRM App

Complete 3-phase Human Resource Management app covering Core HRM, Payroll & Administration, and Advanced HRM.

## Exports
- `@xanos/hrm` / `./config` — `AppConfig`
- `@xanos/hrm/db` — 15 XQL models & schemas:
  - **Phase 1 (Core HRM)**: `HrmEmployeeModel`, `HrmDepartmentModel`, `HrmDesignationModel`, `HrmShiftModel`, `HrmAttendanceModel`, `HrmLeaveModel`
  - **Phase 2 (Payroll & Administration)**: `HrmPayrollModel`, `HrmSalaryStructureModel`, `HrmExpenseClaimModel`, `HrmDocumentModel`, `HrmLifecycleTaskModel`
  - **Phase 3 (Advanced HRM)**: `HrmJobModel`, `HrmApplicantModel`, `HrmPerformanceModel`, `HrmTrainingModel`
- `@xanos/hrm/permission` — `hrmPermission` (`view`, `manage`, `payroll`, `delete`)

## Global Drawers (`Drawer.open`)
All drawers are pure-content global drawers registered via `hrmDrawers` (no `<Sheet>` inside app drawers):

- **Phase 1 — Core HRM**
  - `hrm:employee` — Create/edit employee profile, link Team Member, set `managerId` for Org Chart
  - `hrm:department` — Create/edit department
  - `hrm:designation` — Create/edit designation linked to a department
  - `hrm:shift` — Configure work shift timings, grace period & work days
  - `hrm:leave` — Submit or review employee leave requests
- **Phase 2 — Payroll & Administration**
  - `hrm:salary_structure` — Define base salary, allowances & deductions
  - `hrm:expense_claim` — Submit or approve employee expense claims
  - `hrm:document` — Track contracts, IDs, certificates & expiry dates
  - `hrm:lifecycle_task` — Add onboarding or offboarding checklist tasks
- **Phase 3 — Advanced HRM**
  - `hrm:job` — Post or edit recruitment job openings
  - `hrm:applicant` — Add or move candidates in the hiring pipeline
  - `hrm:performance` — Record goals, ratings & manager feedback
  - `hrm:training` — Schedule or update staff training sessions

## Routes (18 Pages)
- **Phase 1 — Core HRM**
  - `/:org/:branch/hrm` — HRM Overview (KPIs, attendance/department charts, tabbed activity)
  - `/:org/:branch/hrm/employees` — Employee directory & payroll summary
  - `/:org/:branch/hrm/departments` — Departments & designations
  - `/:org/:branch/hrm/designations` — Roles & designations
  - `/:org/:branch/hrm/attendance` — Daily attendance board
  - `/:org/:branch/hrm/leaves` — Leave management
  - `/:org/:branch/hrm/shifts` — Work shifts
  - `/:org/:branch/hrm/self-service` — Employee self-service portal
- **Phase 2 — Payroll & Administration**
  - `/:org/:branch/hrm/payroll` — Monthly payroll generator & payment status
  - `/:org/:branch/hrm/salary-structures` — Salary structures
  - `/:org/:branch/hrm/expenses` — Employee expense claims
  - `/:org/:branch/hrm/documents` — Employee documents
  - `/:org/:branch/hrm/lifecycle` — Onboarding & offboarding checklists
- **Phase 3 — Advanced HRM**
  - `/:org/:branch/hrm/recruitment` — Job openings & applicant pipeline
  - `/:org/:branch/hrm/performance` — Performance reviews
  - `/:org/:branch/hrm/training` — Training programs
  - `/:org/:branch/hrm/org-chart` — Reporting hierarchy / organization chart
  - `/:org/:branch/hrm/analytics` — Workforce analytics
