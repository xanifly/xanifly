import { BarChart3, CalendarCheck, Clock, LayoutDashboard } from "lucide-react";
import type { AppConfig } from "xanos";
import { attendanceDrawers } from "./drawers";
import { attendancePermission } from "./permission";
import { attendanceWidgets } from "./widgets";
import { AttendanceModel, AttendanceShiftModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "attendance",
  name: "Attendance",
  description:
    "Daily staff check-in/out, work shifts, automatic late & absent tracking, leave sync, overview stats, and monthly reports.",
  icon: CalendarCheck,
  color: "#0ea5e9",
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
  order: 91,
  onUninstall: {
    message:
      "Uninstalling Attendance will remove access to attendance logs, shifts, and reports.",
    callback() {},
  },
  permissions: attendancePermission,
  drawers: attendanceDrawers,
  widgets: attendanceWidgets,
  contextMenu: [
    {
      label: "Overview",
      icon: LayoutDashboard,
      href: "/overview",
      permission: "manage",
    },
    { label: "Daily Log", icon: CalendarCheck, href: "/", permission: "view" },
    { label: "Shifts", icon: Clock, href: "/shifts", permission: "manage" },
    {
      label: "Monthly Report",
      icon: BarChart3,
      href: "/reports",
      permission: "reports",
    },
  ],
  ai: {
    models: {
      AttendanceModel,
      AttendanceShiftModel,
    },
    navigate: [
      {
        name: "attendance_overview",
        url: "/attendance/overview",
        description: "Attendance overview & statistics",
      },
      {
        name: "attendance_list",
        url: "/attendance",
        description: "Daily staff attendance log",
      },
      {
        name: "attendance_leaves",
        url: "/attendance/leaves",
        description: "Staff leave requests and approvals",
      },
      {
        name: "attendance_shifts",
        url: "/attendance/shifts",
        description: "Work shifts",
      },
      {
        name: "attendance_reports",
        url: "/attendance/reports",
        description: "Monthly attendance report",
      },
    ],
    actions: [
      {
        name: "create_shift",
        description: "Open the Add Shift drawer.",
        drawer: "attendance:shift",
      },
    ],
  },
};

export default config;
