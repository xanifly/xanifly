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
  /** Core apps always active for this business type that cannot be deactivated. */
  apps: readonly string[];
};

export const BUSINESS_TYPES = {
  retail_store: {
    key: "retail_store",
    label: "Retail Store / Shop",
    category: "retail",
    description: "Physical shops selling goods with counter checkout and stock.",
    apps: ["products", "inventory", "pos"],
  },
  wholesale: {
    key: "wholesale",
    label: "Wholesale & Distribution",
    category: "retail",
    description: "Bulk B2B orders, multi-branch stock, suppliers, and invoicing.",
    apps: ["products", "inventory", "orders"],
  },
  ecommerce: {
    key: "ecommerce",
    label: "E-Commerce / Online Store",
    category: "retail",
    description: "Online product catalog, order fulfillment, shipments, and coupons.",
    apps: ["products", "orders"],
  },
  restaurant: {
    key: "restaurant",
    label: "Restaurant / Cafe",
    category: "food_hospitality",
    description: "Dine-in tables, kitchen tickets, POS, and ingredient inventory.",
    apps: ["products", "pos"],
  },
  salon_spa: {
    key: "salon_spa",
    label: "Salon, Spa & Wellness",
    category: "services",
    description: "Appointments, service menu, retail products, and loyalty.",
    apps: ["services", "bookings"],
  },
  agency: {
    key: "agency",
    label: "Agency / Consulting / IT",
    category: "services",
    description: "Client CRM, projects, service billing, and accounting.",
    apps: ["services", "customers"],
  },
  pharmacy: {
    key: "pharmacy",
    label: "Pharmacy / Medical Store",
    category: "healthcare_education",
    description: "Medicine stock, POS counter, suppliers, and purchases.",
    apps: ["products", "inventory", "pos"],
  },
  clinic: {
    key: "clinic",
    label: "Clinic & Healthcare",
    category: "healthcare_education",
    description: "Patient appointments, services, billing, and staff schedules.",
    apps: ["services", "bookings", "customers"],
  },
  education: {
    key: "education",
    label: "School / Coaching Center",
    category: "healthcare_education",
    description: "Courses, schedules, student records, and fee invoicing.",
    apps: ["services", "customers"],
  },
  manufacturing: {
    key: "manufacturing",
    label: "Manufacturing / Factory",
    category: "operations",
    description: "BOM & production runs, raw stock, purchases, and accounting.",
    apps: ["products", "inventory", "production"],
  },
  logistics: {
    key: "logistics",
    label: "Logistics / Warehouse",
    category: "operations",
    description: "Warehouse tracking, shipments, dispatch, and billing.",
    apps: ["inventory", "orders", "shipments"],
  },
  other: {
    key: "other",
    label: "Other",
    category: "operations",
    description: "Start with core tools and pick the exact apps you need.",
    apps: ["customers", "invoices"],
  },
} as const satisfies Record<string, BusinessTypeDefinition>;

export type BusinessTypeKey = keyof typeof BUSINESS_TYPES;

export function isValidBusinessType(value: string): value is BusinessTypeKey {
  return value in BUSINESS_TYPES;
}

export function getRequiredAppIdsForBusinessType(
  type: string,
): readonly string[] {
  if (!isValidBusinessType(type)) return [];
  return BUSINESS_TYPES[type].apps;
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
