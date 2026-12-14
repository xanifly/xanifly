export const BUSINESS_TYPE_CATEGORIES = {
  retail: "Retail & Commerce",
  food_hospitality: "Food & Hospitality",
  services: "Services",
  healthcare_education: "Healthcare & Education",
  operations: "Operations & Other",
} as const;

export type BusinessTypeCategory = keyof typeof BUSINESS_TYPE_CATEGORIES;

export type BusinessTypeDefinition = {
  key: string;
  label: string;
  category: BusinessTypeCategory;
  description: string;
  defaultApps: readonly string[];
};

export const BUSINESS_TYPES = {
  retail_store: {
    key: "retail_store",
    label: "Retail Store / Shop",
    category: "retail",
    description: "Physical shops selling goods with counter checkout and stock.",
    defaultApps: [
      "products",
      "inventory",
      "pos",
      "suppliers",
      "purchases",
      "customers",
      "invoices",
      "expenses",
      "reports",
    ],
  },
  wholesale: {
    key: "wholesale",
    label: "Wholesale & Distribution",
    category: "retail",
    description: "Bulk B2B orders, multi-branch stock, suppliers, and invoicing.",
    defaultApps: [
      "products",
      "inventory",
      "orders",
      "suppliers",
      "purchases",
      "customers",
      "invoices",
      "accounting",
      "reports",
    ],
  },
  ecommerce: {
    key: "ecommerce",
    label: "E-Commerce / Online Store",
    category: "retail",
    description: "Online product catalog, order fulfillment, shipments, and coupons.",
    defaultApps: [
      "products",
      "inventory",
      "orders",
      "shipments",
      "customers",
      "loyalty",
      "invoices",
      "reports",
    ],
  },
  restaurant: {
    key: "restaurant",
    label: "Restaurant / Cafe",
    category: "food_hospitality",
    description: "Dine-in tables, kitchen tickets, POS, and ingredient inventory.",
    defaultApps: [
      "products",
      "inventory",
      "pos",
      "tables_kitchen",
      "purchases",
      "suppliers",
      "expenses",
      "reports",
    ],
  },
  salon_spa: {
    key: "salon_spa",
    label: "Salon, Spa & Wellness",
    category: "services",
    description: "Appointments, service menu, retail products, and loyalty.",
    defaultApps: [
      "services",
      "bookings",
      "products",
      "pos",
      "customers",
      "loyalty",
      "hrm",
      "reports",
    ],
  },
  agency: {
    key: "agency",
    label: "Agency / Consulting / IT",
    category: "services",
    description: "Client CRM, projects, service billing, and accounting.",
    defaultApps: [
      "services",
      "projects",
      "crm",
      "customers",
      "invoices",
      "expenses",
      "accounting",
      "reports",
    ],
  },
  pharmacy: {
    key: "pharmacy",
    label: "Pharmacy / Medical Store",
    category: "healthcare_education",
    description: "Medicine stock, POS counter, suppliers, and purchases.",
    defaultApps: [
      "products",
      "inventory",
      "pos",
      "suppliers",
      "purchases",
      "customers",
      "invoices",
      "reports",
    ],
  },
  clinic: {
    key: "clinic",
    label: "Clinic & Healthcare",
    category: "healthcare_education",
    description: "Patient appointments, services, billing, and staff schedules.",
    defaultApps: [
      "services",
      "bookings",
      "customers",
      "invoices",
      "expenses",
      "hrm",
      "reports",
    ],
  },
  education: {
    key: "education",
    label: "School / Coaching Center",
    category: "healthcare_education",
    description: "Courses, schedules, student records, and fee invoicing.",
    defaultApps: [
      "services",
      "bookings",
      "customers",
      "invoices",
      "hrm",
      "expenses",
      "reports",
    ],
  },
  manufacturing: {
    key: "manufacturing",
    label: "Manufacturing / Factory",
    category: "operations",
    description: "BOM & production runs, raw stock, purchases, and accounting.",
    defaultApps: [
      "products",
      "inventory",
      "production",
      "suppliers",
      "purchases",
      "orders",
      "invoices",
      "accounting",
      "reports",
    ],
  },
  logistics: {
    key: "logistics",
    label: "Logistics / Warehouse",
    category: "operations",
    description: "Warehouse tracking, shipments, dispatch, and billing.",
    defaultApps: [
      "inventory",
      "orders",
      "shipments",
      "customers",
      "invoices",
      "expenses",
      "reports",
    ],
  },
  other: {
    key: "other",
    label: "Other",
    category: "operations",
    description: "Start with core tools and pick the exact apps you need.",
    defaultApps: ["customers", "invoices", "expenses", "reports"],
  },
} as const satisfies Record<string, BusinessTypeDefinition>;

export type BusinessTypeKey = keyof typeof BUSINESS_TYPES;

export function isValidBusinessType(value: string): value is BusinessTypeKey {
  return value in BUSINESS_TYPES;
}

export function getDefaultAppIdsForBusinessType(
  type: BusinessTypeKey,
): readonly string[] {
  return BUSINESS_TYPES[type].defaultApps;
}

export function getGroupedBusinessTypes(): Array<{
  category: BusinessTypeCategory;
  label: string;
  types: BusinessTypeDefinition[];
}> {
  const allTypes = Object.values(BUSINESS_TYPES) as BusinessTypeDefinition[];
  return (
    Object.entries(BUSINESS_TYPE_CATEGORIES) as Array<
      [BusinessTypeCategory, string]
    >
  )
    .map(([category, label]) => ({
      category,
      label,
      types: allTypes.filter((item) => item.category === category),
    }))
    .filter((group) => group.types.length > 0);
}
