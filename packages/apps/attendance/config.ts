import { CalendarCheck, Clock } from "lucide-react";
import type { AppConfig } from "xanos";
import { attendanceDrawers } from "./drawers";
import { attendancePermission } from "./permission";
import { HrmAttendanceModel, HrmShiftModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "attendance",
  name: "Attendance",
  description: "Daily staff check-in, attendance tracking & work shifts.",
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
    message: "Uninstalling Attendance will remove all attendance logs and shift settings.",
    callback() {},
  },
  permissions: attendancePermission,
  drawers: attendanceDrawers,
  contextMenu: [
    { label: "Attendance", icon: CalendarCheck, href: "/", permission: "view" },
    { label: "Shifts", icon: Clock, href: "/shifts", permission: "view" },
  ],
  ai: {
    models: { HrmAttendanceModel, HrmShiftModel },
    navigate: [
      { name: "attendance_list", url: "/attendance", description: "Daily staff attendance" },
      { name: "attendance_shifts", url: "/attendance/shifts", description: "Work shifts" },
    ],
    actions: [
      { name: "create_shift", description: "Open the Add Shift drawer.", drawer: "attendance:shift" },
    ],
  },
};

export default config;
