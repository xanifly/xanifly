import {
  Briefcase,
  CalendarClock,
  ClipboardList,
  Contact,
  FolderKanban,
  Landmark,
  Layers,
  UserCheck,
} from "lucide-react";
import {
  getRequiredAppIdsForBusinessType,
  resolveBusinessTypeKey,
  type BusinessTypeKey,
} from "@/config/businessApps";
import type { RegisteredAppEntry } from "@/lib/appRegistry";
import type {
  AppCategory,
  AppDocsComponent,
  AppIconComponent,
  AppPermission,
  AppUninstallConfig,
} from "@/types/app";

export type CatalogAppItem = {
  id: string;
  name: string;
  description: string;
  icon: AppIconComponent;
  color: string;
  category?: AppCategory;
  businessTypes?: readonly BusinessTypeKey[];
  onUninstall?: AppUninstallConfig;
  appdocs?: AppDocsComponent;
  permissions: readonly AppPermission[];
  live: boolean;
};

export const DEFAULT_APP_COLOR = "#2563eb";

const EXTRA_APP_CATALOG: Array<Omit<CatalogAppItem, "live">> = [
  {
    id: "crm",
    name: "CRM",
    description: "Customer directory, leads, and follow-up pipelines.",
    icon: Contact,
    color: "#ec4899",
    category: "crm",
    businessTypes: [
      "retail_ecommerce",
      "fashion_lifestyle",
      "electronics_tech",
      "home_living",
      "wholesale_distribution",
      "professional_services",
      "travel_hospitality",
      "construction_real_estate",
    ],
    onUninstall: {
      message:
        "Uninstalling CRM will permanently delete all leads, pipelines, and follow-up notes.",
      callback() {},
    },
    permissions: [
      {
        key: "crm:view",
        label: "View CRM",
        description: "Access leads, pipelines, and customer interaction logs.",
      },
    ],
  },
  {
    id: "purchases",
    name: "Purchases",
    description: "Supplier purchase orders, stock receiving, and bills.",
    icon: ClipboardList,
    color: "#f59e0b",
    category: "inventory",
    businessTypes: [
      "retail_ecommerce",
      "fashion_lifestyle",
      "electronics_tech",
      "home_living",
      "wholesale_distribution",
      "food_beverage",
      "health_beauty",
      "manufacturing_production",
      "construction_real_estate",
      "agriculture_farming",
    ],
    onUninstall: {
      message:
        "Uninstalling Purchases will permanently delete purchase orders, receiving logs, and supplier bills.",
      callback() {},
    },
    permissions: [
      {
        key: "purchases:view",
        label: "View purchases",
        description: "Browse purchase orders and supplier bills.",
      },
    ],
  },
  {
    id: "accounting",
    name: "Accounting",
    description: "General ledger, journals, P&L, and balance sheets.",
    icon: Landmark,
    color: "#8b5cf6",
    category: "finance",
    businessTypes: [
      "retail_ecommerce",
      "wholesale_distribution",
      "manufacturing_production",
      "professional_services",
      "construction_real_estate",
      "transportation_logistics",
      "travel_hospitality",
      "other",
    ],
    onUninstall: {
      message:
        "Uninstalling Accounting will permanently remove chart of accounts, journal entries, and ledger balances.",
      callback() {},
    },
    permissions: [
      {
        key: "accounting:view",
        label: "View accounting",
        description: "Access ledgers, journal entries, and financial reports.",
      },
    ],
  },
  {
    id: "hrm",
    name: "HRM & Payroll",
    description: "Staff attendance, shifts, leave, and payroll.",
    icon: UserCheck,
    color: "#d946ef",
    category: "hr",
    businessTypes: [
      "retail_ecommerce",
      "food_beverage",
      "health_beauty",
      "manufacturing_production",
      "professional_services",
      "education_training",
      "travel_hospitality",
      "construction_real_estate",
      "transportation_logistics",
    ],
    onUninstall: {
      message:
        "Uninstalling HRM & Payroll will permanently remove staff attendance logs, leave balances, and payroll runs.",
      callback() {},
    },
    permissions: [
      {
        key: "hrm:view",
        label: "View HRM",
        description: "Browse staff profiles, attendance, and payroll runs.",
      },
    ],
  },
  {
    id: "bookings",
    name: "Bookings",
    description: "Appointments, reservations, and calendar scheduling.",
    icon: CalendarClock,
    color: "#3b82f6",
    category: "operations",
    businessTypes: [
      "health_beauty",
      "travel_hospitality",
      "professional_services",
      "education_training",
      "food_beverage",
    ],
    onUninstall: {
      message:
        "Uninstalling Bookings will permanently delete all scheduled appointments and reservation history.",
      callback() {},
    },
    permissions: [
      {
        key: "bookings:view",
        label: "View bookings",
        description: "View calendar appointments and reservation slots.",
      },
    ],
  },
  {
    id: "services",
    name: "Services",
    description: "Service catalog, durations, and assigned specialists.",
    icon: Briefcase,
    color: "#9333ea",
    category: "operations",
    businessTypes: [
      "health_beauty",
      "professional_services",
      "education_training",
      "travel_hospitality",
      "electronics_tech",
      "construction_real_estate",
    ],
    onUninstall: {
      message:
        "Uninstalling Services will permanently delete your service menu, rates, and specialist assignments.",
      callback() {},
    },
    permissions: [
      {
        key: "services:view",
        label: "View services",
        description: "Browse offered services, pricing, and durations.",
      },
    ],
  },
  {
    id: "projects",
    name: "Projects",
    description: "Client projects, milestones, tasks, and time tracking.",
    icon: FolderKanban,
    color: "#84cc16",
    category: "operations",
    businessTypes: [
      "professional_services",
      "construction_real_estate",
      "manufacturing_production",
      "electronics_tech",
    ],
    onUninstall: {
      message:
        "Uninstalling Projects will permanently delete project boards, milestones, tasks, and time logs.",
      callback() {},
    },
    permissions: [
      {
        key: "projects:view",
        label: "View projects",
        description: "Browse client projects, tasks, and milestones.",
      },
    ],
  },
];

export function getRequiredAppSet(
  businessType: string,
  registeredApps: readonly RegisteredAppEntry[],
): Set<string> {
  const resolvedType = resolveBusinessTypeKey(businessType);
  const ids = new Set<string>(getRequiredAppIdsForBusinessType(businessType));
  for (const app of registeredApps) {
    if (
      app.required &&
      (!app.businessTypes ||
        (resolvedType !== undefined && app.businessTypes.includes(resolvedType)))
    ) {
      ids.add(app.id);
    }
  }
  return ids;
}

export function buildOrgAppCatalog({
  registeredApps,
  businessType,
  installedApps,
  requiredSet,
}: {
  registeredApps: readonly RegisteredAppEntry[];
  businessType: string;
  installedApps: readonly string[];
  requiredSet: ReadonlySet<string>;
}): CatalogAppItem[] {
  const byId = new Map<string, CatalogAppItem>();

  for (const app of registeredApps) {
    byId.set(app.id, {
      id: app.id,
      name: app.name,
      description: app.description,
      icon: app.icon,
      color: app.color ?? DEFAULT_APP_COLOR,
      category: app.category ?? "other",
      businessTypes: app.businessTypes,
      onUninstall: app.onUninstall,
      appdocs: app.appdocs,
      permissions: app.permissions,
      live: true,
    });
  }

  for (const extra of EXTRA_APP_CATALOG) {
    if (!byId.has(extra.id)) {
      byId.set(extra.id, { ...extra, live: false });
    }
  }

  for (const installed of installedApps) {
    if (!byId.has(installed)) {
      const label = installed
        .split(/[_-]+/)
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join(" ");
      byId.set(installed, {
        id: installed,
        name: label,
        description: "Installed organization module.",
        icon: Layers,
        color: DEFAULT_APP_COLOR,
        category: "other",
        permissions: [],
        live: false,
      });
    }
  }

  const resolvedType = resolveBusinessTypeKey(businessType);

  return Array.from(byId.values())
    .filter((item) => {
      const isRequired = requiredSet.has(item.id);
      const isEnabled = isRequired || installedApps.includes(item.id);
      const isRelated = Boolean(
        resolvedType && item.businessTypes?.includes(resolvedType),
      );
      return isRequired || isRelated || isEnabled;
    })
    .sort((a, b) => {
      const aReq = requiredSet.has(a.id) ? 0 : 1;
      const bReq = requiredSet.has(b.id) ? 0 : 1;
      return aReq - bReq;
    });
}

export function resolveUninstallInfo(item: CatalogAppItem): {
  message: string;
  callback?: () => void | Promise<void>;
} {
  if (item.onUninstall) {
    return {
      message: item.onUninstall.message,
      callback: item.onUninstall.callback,
    };
  }
  return {
    message: `Uninstalling ${item.name} will permanently remove all module records and related tables for this organization.`,
  };
}
