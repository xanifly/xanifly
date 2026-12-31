import { AlertTriangle, LayoutDashboard, ShieldCheck, Truck } from "lucide-react";
import type { AppConfig } from "xanos";
import { WarrantyClaimModel } from "./db";
import { warrantyDrawers } from "./drawers";
import { warrantyPermission } from "./permission";
import { warrantyWidgets } from "./widgets";

const config: AppConfig = {
  type: "app",
  id: "warranty",
  name: "Warranty",
  description:
    "Track products sent to suppliers or received from customers under warranty with return deadlines and overdue alerts.",
  icon: ShieldCheck,
  color: "#14b8a6",
  category: "operations",
  audience: "organization",
  order: 55,
  onUninstall: {
    message:
      "Uninstalling Warranty will remove access to all warranty claim records.",
    callback() {},
  },
  permissions: warrantyPermission,
  drawers: warrantyDrawers,
  widgets: warrantyWidgets,
  apps: {
    tasks: {
      entityType: "warranty_claim",
      label: "Warranty",
      sidebar: {
        label: "Warranty Tasks",
        icon: ShieldCheck,
        description: "Follow-up tasks linked to warranty claims",
      },
      showInAll: true,
    },
  },
  contextMenu: [
    {
      label: "Overview",
      icon: LayoutDashboard,
      href: "/overview",
      permission: "view",
    },
    { label: "All Claims", icon: ShieldCheck, href: "/", permission: "view" },
    {
      label: "With Suppliers",
      icon: Truck,
      href: "/suppliers",
      permission: "view",
    },
    {
      label: "Overdue",
      icon: AlertTriangle,
      href: "/overdue",
      permission: "view",
    },
  ],
  ai: {
    models: { WarrantyClaimModel },
    navigate: [
      {
        name: "warranty_overview",
        url: "/warranty/overview",
        description: "Warranty claims overview & statistics",
      },
      {
        name: "warranty_claims",
        url: "/warranty",
        description: "All warranty claims and returns",
      },
      {
        name: "warranty_suppliers",
        url: "/warranty/suppliers",
        description: "Products currently sent to suppliers for warranty",
      },
      {
        name: "warranty_overdue",
        url: "/warranty/overdue",
        description: "Overdue warranty items past expected return date",
      },
    ],
    actions: [
      {
        name: "create_warranty_claim",
        description: "Open the Add Warranty Claim drawer.",
        drawer: "warranty:claim",
      },
    ],
  },
};

export default config;
