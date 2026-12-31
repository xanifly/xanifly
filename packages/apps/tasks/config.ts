import {
  AlertTriangle,
  CalendarClock,
  LayoutDashboard,
  ListTodo,
  UserCheck,
} from "lucide-react";
import type { AppConfig } from "xanos";
import {
  TaskAssigneeModel,
  TaskCommentModel,
  TaskModel,
  TaskSubtaskModel,
} from "./db";
import { tasksDrawers } from "./drawers";
import { tasksPermission } from "./permission";
import { tasksWidgets } from "./widgets";

const config: AppConfig = {
  type: "app",
  id: "tasks",
  name: "Tasks",
  description:
    "Universal task engine for follow-ups, customer inquiries, checklists, comments, and team to-dos across all apps.",
  icon: ListTodo,
  color: "#0ea5e9",
  category: "operations",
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
  order: 50,
  onUninstall: {
    message:
      "Uninstalling Tasks will remove access to all tasks, checklists, and comments.",
    callback() {},
  },
  permissions: tasksPermission,
  drawers: tasksDrawers,
  widgets: tasksWidgets,
  contextMenu: [
    { label: "Overview", icon: LayoutDashboard, href: "/overview", permission: "view" },
    { label: "All Tasks", icon: ListTodo, href: "/", permission: "view" },
    { label: "My Tasks", icon: UserCheck, href: "/my", permission: "view" },
    { label: "Today", icon: CalendarClock, href: "/today", permission: "view" },
    { label: "Overdue", icon: AlertTriangle, href: "/overdue", permission: "view" },
  ],
  ai: {
    models: {
      TaskModel,
      TaskSubtaskModel,
      TaskCommentModel,
      TaskAssigneeModel,
    },
    navigate: [
      { name: "tasks_overview", url: "/tasks/overview", description: "Tasks overview & priority statistics" },
      { name: "tasks_all", url: "/tasks", description: "All tasks across all apps" },
      { name: "tasks_my", url: "/tasks/my", description: "Tasks assigned to the current user" },
      { name: "tasks_today", url: "/tasks/today", description: "Tasks due today and overdue" },
      { name: "tasks_overdue", url: "/tasks/overdue", description: "Overdue tasks" },
    ],
    actions: [
      {
        name: "create_task",
        description: "Open the New Task drawer.",
        drawer: "tasks:task",
      },
    ],
  },
};

export default config;
