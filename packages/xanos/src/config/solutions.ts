import {
  BedDouble,
  Boxes,
  Building2,
  Calculator,
  ClipboardList,
  Factory,
  Globe,
  GraduationCap,
  Headset,
  HeartPulse,
  Kanban,
  Megaphone,
  Repeat,
  ShoppingCart,
  Store,
  UserCheck,
  Users,
  UtensilsCrossed,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type SolutionPhase = 1 | 2;

export type SolutionStatus = "available" | "planned";

export interface SolutionDefinition {
  key: string;
  label: string;
  description: string;
  idealFor?: string;
  highlights?: readonly string[];
  phase: SolutionPhase;
  status: SolutionStatus;
  icon: LucideIcon;
  color: string;
  /** Fixed Xanifly app slugs installed with this solution. */
  apps: readonly string[];
  /** Future planned modules (informational only). */
  plannedApps?: readonly string[];
  keywords: readonly string[];
}

export const SOLUTIONS: readonly SolutionDefinition[] = [
  // Phase 1 — Core market
  {
    key: "ecommerce_omnichannel",
    label: "Ecommerce & Omnichannel",
    description: "Online orders, catalog, stock, shipping, promos & customer chat.",
    idealFor: "Online stores, social commerce brands & multi-channel sellers.",
    highlights: [
      "Manage products, variants, pricing & barcode labels in one catalog",
      "Track multi-branch stock levels, alerts & damage adjustments",
      "Process online orders with courier/shipment booking & COD tracking",
      "Reply to customers via unified inbox with AI auto-reply & promo coupons",
    ],
    phase: 1,
    status: "available",
    icon: ShoppingCart,
    color: "#2563eb",
    apps: [
      "products",
      "inventory",
      "orders",
      "customers",
      "shipments",
      "promotions",
      "chat",
    ],
    keywords: ["ecommerce", "online", "store", "shop", "omnichannel", "delivery"],
  },
  {
    key: "retail_management",
    label: "Retail Management",
    description: "POS checkout, inventory, orders, customers & daily finance.",
    idealFor: "Retail shops, boutiques, supermarkets & physical counters.",
    highlights: [
      "Fast POS checkout with grid/list view, cart hold & keyboard shortcuts",
      "Real-time stock deduction across branches on every sale",
      "Track customer profiles, purchase history & due balances",
      "Monitor daily cash balance, income, expenses & P&L summary",
    ],
    phase: 1,
    status: "available",
    icon: Store,
    color: "#0ea5e9",
    apps: ["products", "inventory", "pos", "orders", "customers", "finance"],
    keywords: ["retail", "pos", "shop", "supermarket", "boutique", "counter"],
  },
  {
    key: "inventory_management",
    label: "Inventory Management",
    description: "Product catalog, branch stock, suppliers & purchase orders.",
    idealFor: "Stock-heavy businesses needing tight inventory & supplier control.",
    highlights: [
      "Real-time stock levels, low-stock alerts & movement audit history",
      "Branch-to-branch transfers & physical stock reconciliation audits",
      "Barcode label generation & printing per product variant",
      "Supplier directory, payable ledger & purchase order receiving",
    ],
    phase: 1,
    status: "available",
    icon: Boxes,
    color: "#8b5cf6",
    apps: ["products", "inventory", "suppliers", "purchases"],
    keywords: ["inventory", "stock", "sku", "barcode", "audit"],
  },
  {
    key: "crm_management",
    label: "CRM Management",
    description: "Customer directory, omnichannel inbox, orders & promotions.",
    idealFor: "Sales & relationship teams focused on repeat customers.",
    highlights: [
      "Centralized customer profiles with dues, notes & order history",
      "Unified inbox for Web Chat, WhatsApp, Messenger, Instagram & SMS",
      "AI auto-reply with one-click human takeover & quick reply templates",
      "Targeted discount coupons & offers to boost repeat sales",
    ],
    phase: 1,
    status: "available",
    icon: Users,
    color: "#ec4899",
    apps: ["customers", "chat", "orders", "promotions"],
    keywords: ["crm", "leads", "customers", "sales", "pipeline"],
  },
  {
    key: "accounting_management",
    label: "Accounting Management",
    description: "Income, expenses, accounts, invoices, purchases & suppliers.",
    idealFor: "Businesses tracking cash flow, expenses, payables & P&L.",
    highlights: [
      "Multi-account cash & bank balance tracking with auto balance updates",
      "Unified income & expense categories with custom icons & transfers",
      "Profit & Loss reports linked directly to order revenue & item cost",
      "Track supplier payables, purchase bills & B2B invoice collections",
    ],
    phase: 1,
    status: "available",
    icon: Calculator,
    color: "#10b981",
    apps: ["finance", "invoices", "orders", "purchases", "suppliers"],
    keywords: ["accounting", "finance", "ledger", "expense", "income", "pnl"],
  },
  {
    key: "hrm",
    label: "HRM",
    description: "Employees, departments, roles, attendance, leaves & payroll.",
    idealFor: "Growing teams managing staff, shifts, attendance & salaries.",
    highlights: [
      "Overview dashboard with headcount, attendance & payroll insights",
      "Departments, roles/designations, shifts & daily attendance board",
      "Leave approvals, employee self-service, expenses & documents",
      "Monthly payroll, salary structures, recruitment, training & org chart",
    ],
    phase: 1,
    status: "available",
    icon: UserCheck,
    color: "#6366f1",
    apps: [
      "employees",
      "attendance",
      "staff-leaves",
      "payroll",
      "staff-expenses",
      "staff-performance",
      "staff-hiring",
      "staff-training",
    ],
    keywords: ["hrm", "hr", "staff", "payroll", "attendance", "leave", "employee"],
  },
  {
    key: "customer_support",
    label: "Customer Support",
    description: "Unified inbox, calls, AI handoff, customer profiles & orders.",
    idealFor: "Support teams handling customer queries across chat & calls.",
    highlights: [
      "Single 3-column inbox for Web Chat, social channels, SMS & calls",
      "AI auto-reply with instant pause/takeover for human agents",
      "Call logs, callback actions & reusable /slash quick replies",
      "Create orders or save customer profiles directly from any chat",
    ],
    phase: 1,
    status: "available",
    icon: Headset,
    color: "#06b6d4",
    apps: ["chat", "customers", "orders"],
    keywords: ["support", "helpdesk", "chat", "call", "inbox", "ticket"],
  },
  {
    key: "marketing_management",
    label: "Marketing Management",
    description: "Coupons, promo offers, customer segments & messaging.",
    idealFor: "Teams running promotions, campaigns & customer follow-ups.",
    highlights: [
      "Create percentage or flat discount coupons with min-spend rules",
      "Set usage caps & expiry dates for promotional campaigns",
      "Access customer profiles & follow up across chat channels",
      "Embeddable Web Chat widget to capture & assist site visitors",
    ],
    phase: 1,
    status: "available",
    icon: Megaphone,
    color: "#f59e0b",
    apps: ["promotions", "customers", "chat"],
    keywords: ["marketing", "campaign", "coupon", "promo", "offer"],
  },

  // Phase 2 — Expansion
  {
    key: "wholesale_management",
    label: "Wholesale Management",
    description: "Bulk orders, B2B invoices, suppliers, purchases & stock.",
    idealFor: "Distributors, dealers & B2B bulk suppliers.",
    highlights: [
      "Manage bulk product catalog, multi-branch stock & pricing",
      "Track dealer/customer dues, orders & B2B invoices",
      "Create supplier purchase orders with automatic stock-in",
      "Monitor supplier payable ledgers & movement reports",
    ],
    phase: 2,
    status: "available",
    icon: ClipboardList,
    color: "#3b82f6",
    apps: [
      "products",
      "inventory",
      "orders",
      "customers",
      "suppliers",
      "purchases",
      "invoices",
    ],
    keywords: ["wholesale", "b2b", "distribution", "bulk", "dealer"],
  },
  {
    key: "procurement_management",
    label: "Procurement Management",
    description: "Vendor directory, purchase orders, stock-in & expense tracking.",
    idealFor: "Purchasing teams managing vendor orders & receiving.",
    highlights: [
      "Centralized supplier directory & payable ledger",
      "Create & receive purchase orders synced with inventory",
      "Automatic movement logging on every received batch",
      "Track procurement spend across finance accounts",
    ],
    phase: 2,
    status: "available",
    icon: ClipboardList,
    color: "#14b8a6",
    apps: ["suppliers", "purchases", "inventory", "finance"],
    keywords: ["procurement", "purchasing", "vendor", "supplier", "po"],
  },
  {
    key: "manufacturing_management",
    label: "Manufacturing Management",
    description: "Raw materials, suppliers, purchase orders & inventory control.",
    phase: 2,
    status: "planned",
    icon: Factory,
    color: "#64748b",
    apps: ["products", "inventory", "suppliers", "purchases"],
    plannedApps: ["Production", "BOM"],
    keywords: ["manufacturing", "factory", "production", "bom"],
  },
  {
    key: "project_management",
    label: "Project Management",
    description: "Team coordination, clients & service billing.",
    phase: 2,
    status: "planned",
    icon: Kanban,
    color: "#7c3aed",
    apps: ["employees", "customers", "invoices"],
    plannedApps: ["Projects", "Tasks"],
    keywords: ["project", "tasks", "agency", "milestone"],
  },
  {
    key: "subscription_management",
    label: "Subscription Management",
    description: "Recurring customers, invoices & revenue tracking.",
    phase: 2,
    status: "planned",
    icon: Repeat,
    color: "#0284c7",
    apps: ["customers", "invoices", "finance"],
    plannedApps: ["Subscriptions", "Recurring Billing"],
    keywords: ["subscription", "saas", "recurring", "billing"],
  },
  {
    key: "website_management",
    label: "Website Management",
    description: "Storefront catalog, orders, live web chat & promos.",
    phase: 2,
    status: "planned",
    icon: Globe,
    color: "#2563eb",
    apps: ["products", "orders", "chat", "promotions"],
    plannedApps: ["Website Builder", "Pages"],
    keywords: ["website", "cms", "landing", "builder", "storefront"],
  },
  {
    key: "warehouse_management",
    label: "Warehouse Management",
    description: "Multi-branch stock levels, audits, transfers & shipments.",
    idealFor: "Warehouses, fulfillment hubs & multi-location operations.",
    highlights: [
      "Multi-branch stock visibility, low-stock & out-of-stock alerts",
      "Inter-branch stock transfers with draft/in-transit tracking",
      "Physical stock audits & reconciliation logs",
      "Dispatch & shipment tracking tied to product inventory",
    ],
    phase: 2,
    status: "available",
    icon: Warehouse,
    color: "#a855f7",
    apps: ["products", "inventory", "shipments", "suppliers"],
    keywords: ["warehouse", "logistics", "fulfillment", "storage", "transfer"],
  },
  {
    key: "education_management",
    label: "Education Management",
    description: "Staff management, student contacts & fee accounting.",
    phase: 2,
    status: "planned",
    icon: GraduationCap,
    color: "#4f46e5",
    apps: ["employees", "customers", "finance"],
    plannedApps: ["Courses", "Students"],
    keywords: ["education", "school", "academy", "course", "training"],
  },
  {
    key: "healthcare_management",
    label: "Healthcare Management",
    description: "Patients, staff scheduling, billing & accounting.",
    phase: 2,
    status: "planned",
    icon: HeartPulse,
    color: "#ef4444",
    apps: ["customers", "employees", "invoices", "finance"],
    plannedApps: ["Patients", "Appointments"],
    keywords: ["healthcare", "clinic", "hospital", "doctor", "pharmacy"],
  },
  {
    key: "hotel_management",
    label: "Hotel Management",
    description: "Guests, staff, front-desk POS & revenue tracking.",
    phase: 2,
    status: "planned",
    icon: BedDouble,
    color: "#d97706",
    apps: ["customers", "employees", "pos", "finance"],
    plannedApps: ["Rooms", "Bookings"],
    keywords: ["hotel", "resort", "hospitality", "booking", "room"],
  },
  {
    key: "real_estate_management",
    label: "Real Estate Management",
    description: "Client inquiries, chat follow-ups, invoices & finance.",
    phase: 2,
    status: "planned",
    icon: Building2,
    color: "#0d9488",
    apps: ["customers", "chat", "invoices", "finance"],
    plannedApps: ["Properties", "Listings"],
    keywords: ["real estate", "property", "broker", "rental", "apartment"],
  },
  {
    key: "restaurant_management",
    label: "Restaurant Management",
    description: "Menu items, stock, POS counter, orders & customer profiles.",
    idealFor: "Restaurants, cafes, bakeries & cloud kitchens.",
    highlights: [
      "Fast counter POS for dine-in, takeaway & quick orders",
      "Organize menu items & categories with images",
      "Track ingredient/item stock levels & daily wastage",
      "Save repeat customers & view daily order summaries",
    ],
    phase: 2,
    status: "available",
    icon: UtensilsCrossed,
    color: "#f97316",
    apps: ["products", "inventory", "pos", "orders", "customers"],
    plannedApps: ["Tables", "Kitchen Display"],
    keywords: ["restaurant", "cafe", "food", "kitchen", "bakery", "dine"],
  },
];

export const SOLUTION_MAP: Readonly<Record<string, SolutionDefinition>> =
  Object.fromEntries(SOLUTIONS.map((s) => [s.key, s]));

export const SOLUTION_PHASES: ReadonlyArray<{
  phase: SolutionPhase;
  label: string;
  description: string;
  solutions: readonly SolutionDefinition[];
}> = [
  {
    phase: 1,
    label: "Phase 1 — Core Market",
    description: "Essential business suites ready to install right away.",
    solutions: SOLUTIONS.filter((s) => s.phase === 1),
  },
  {
    phase: 2,
    label: "Phase 2 — Expansion",
    description: "Industry-specific solutions built on Xanifly modules.",
    solutions: SOLUTIONS.filter((s) => s.phase === 2),
  },
];

export function getSolutionDefinition(
  key: string,
): SolutionDefinition | undefined {
  return SOLUTION_MAP[key];
}

export function isValidSolutionKey(key: string): boolean {
  return Boolean(SOLUTION_MAP[key]);
}

/**
 * Returns deduplicated app slugs required by the given solution keys.
 */
export function getRequiredAppsForSolutions(
  solutionKeys: readonly string[],
): string[] {
  const set = new Set<string>();
  for (const key of solutionKeys) {
    const def = SOLUTION_MAP[key];
    if (!def) continue;
    for (const app of def.apps) {
      set.add(app);
    }
  }
  return Array.from(set);
}

/**
 * Returns which apps would be removed vs kept when uninstalling a solution.
 * Shared apps still required by any OTHER installed solution are ALWAYS kept.
 */
export function computeSolutionUninstallPlan(
  targetSolutionKey: string,
  installedSolutionKeys: readonly string[],
): { removeApps: string[]; keepApps: string[] } {
  const targetDef = SOLUTION_MAP[targetSolutionKey];
  if (!targetDef) return { removeApps: [], keepApps: [] };

  const remainingKeys = installedSolutionKeys.filter(
    (k) => k !== targetSolutionKey,
  );
  const stillNeeded = new Set(getRequiredAppsForSolutions(remainingKeys));

  const removeApps: string[] = [];
  const keepApps: string[] = [];

  for (const app of targetDef.apps) {
    if (stillNeeded.has(app)) keepApps.push(app);
    else removeApps.push(app);
  }

  return { removeApps, keepApps };
}

/**
 * Map of appId -> list of installed solution labels that require this app.
 */
export function getSolutionsByApp(
  installedSolutionKeys: readonly string[],
): Map<string, SolutionDefinition[]> {
  const map = new Map<string, SolutionDefinition[]>();
  for (const key of installedSolutionKeys) {
    const def = SOLUTION_MAP[key];
    if (!def) continue;
    for (const app of def.apps) {
      const list = map.get(app) ?? [];
      list.push(def);
      map.set(app, list);
    }
  }
  return map;
}
