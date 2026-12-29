# `@xanos/attendance` — Staff Attendance, Shifts & Reports App

Daily attendance tracking built on top of core `organization_teams` (`@xanos/employees/lib`) with time-gated one-click check-in/check-out, work shifts, automatic status computation (`present`, `late`, `absent`, `leave`), auto check-out, leave requests, overview analytics, and monthly CSV reports.

## Exports
- `@xanos/attendance` / `./config` — `AppConfig`, context menu, AI models/navigation/actions
- `@xanos/attendance/db` — `AttendanceModel`, `AttendanceShiftModel`, `AttendanceSchema`, `AttendanceShiftSchema`, `AttendanceStatus`
- `@xanos/attendance/permission` — `attendancePermission`
- `@xanos/attendance/drawers` — `attendanceDrawers` (`attendance:shift`)
- `@xanos/attendance/utils` — Status metadata, `computeAttendanceMetrics`, `formatMinutesToHours`, `formatMinutesAsTime12h`, `getAttendanceWindowState`, date helpers

## Permissions (`attendancePermission`, audience: `organization`)
- `attendance:view` — View daily attendance logs and work shifts
- `attendance:manage` — Mark attendance, record check-in/out times, sync leaves, and configure shifts
- `attendance:reports` — View and export monthly staff attendance reports
- `attendance:delete` — Delete attendance or shift records

## Database Schemas (`packages/apps/attendance/schemas/`)
- `AttendanceSchema` (`attendance`) — Daily staff log with `shift`, `date`, `checkInTime`, `checkOutTime`, `workMinutes`, `lateMinutes`, `status` (`present`, `late`, `absent`, `leave`), `note`, `markedBy`
- `AttendanceShiftSchema` (`attendance_shifts`) — Shift schedule with `startTime`, `endTime`, `graceMinutes`, `workDays`, `status`
- Reuses core `OrganizationOfficeHourSchema` (`organization_office_hours` from `xanos/db`) configured in **Settings → Office Hours**

## Routes
- `/:org/:branch/attendance/overview` — Overview dashboard (`manage` or `reports` permission) with `DateRangeFilter`, conditional department filter, 5 sparkline KPI cards, stacked daily trend bar chart, status breakdown, and recent activity table
- `/:org/:branch/attendance` — Manager **Daily Log** table (`attendance:manage`) or focused **My Attendance** self-service card (for regular staff without `manage`) with date switcher, confirmation dialogs on Check In / Check Out, time-gated actions (Check In opens 1 hour before `openTime` until `closeTime`; Check Out hidden after `closeTime`), read-only auto-computed status badges, `TimePicker` `Adjust Time` dialog, `Note` dialog with hover tooltip, and `Delete` action (`attendance:delete`)
- `/:org/:branch/attendance/leaves` — Branch-wise Leave Management (reuses `EmployeeLeaveModel` & `employees:leave` drawer) with tabs, search, Approve/Reject, and Delete. Shown in the Attendance sidebar only when the `employees` app is not installed and the user has `manage`.
- `/:org/:branch/attendance/shifts` — Work shift schedules (12-hour format) & grace period settings (`attendance:manage`)
- `/:org/:branch/attendance/reports` — Monthly summary with attendance rate (`%`), total hours, and CSV export (`attendance:reports`)
- Office Hours schedule is managed centrally under `/:org/:branch/settings/office-hours`

## Widgets
- `attendance:today` — Dashboard KPI card showing today's check-in count and status breakdown (`attendance:view`)
