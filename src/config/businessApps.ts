export const BUSINESS_TYPE_CATEGORIES = {
  retail: "Retail & Commerce",
  food_hospitality: "Food & Hospitality",
  services: "Services & Appointments",
  healthcare: "Healthcare",
  education: "Education & Training",
  production_logistics: "Manufacturing, Logistics & Property",
  other: "Other",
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
    label: "Retail Store / General Shop",
    category: "retail",
    description: "Physical shops selling goods with counter checkout and stock.",
    defaultApps: ["products", "inventory", "pos", "suppliers", "purchases", "customers", "invoices", "expenses", "reports"],
  },
  supermarket: {
    key: "supermarket",
    label: "Grocery / Supermarket",
    category: "retail",
    description: "High-volume retail with fast POS, suppliers, and loyalty.",
    defaultApps: ["products", "inventory", "pos", "suppliers", "purchases", "customers", "loyalty", "expenses", "reports"],
  },
  wholesale: {
    key: "wholesale",
    label: "Wholesale & Distribution",
    category: "retail",
    description: "Bulk B2B orders, multi-branch stock, suppliers, and invoicing.",
    defaultApps: ["products", "inventory", "orders", "suppliers", "purchases", "customers", "invoices", "accounting", "reports"],
  },
  ecommerce: {
    key: "ecommerce",
    label: "E-Commerce / Online Store",
    category: "retail",
    description: "Online product catalog, order fulfillment, shipments, and coupons.",
    defaultApps: ["products", "inventory", "orders", "shipments", "customers", "loyalty", "invoices", "reports"],
  },
  electronics: {
    key: "electronics",
    label: "Electronics & Mobile Shop",
    category: "retail",
    description: "Retail goods plus repair/warranty service tracking.",
    defaultApps: ["products", "inventory", "pos", "services", "projects", "suppliers", "purchases", "customers", "invoices", "reports"],
  },
  fashion: {
    key: "fashion",
    label: "Fashion & Apparel",
    category: "retail",
    description: "Size/color product variants, POS, and customer loyalty.",
    defaultApps: ["products", "inventory", "pos", "orders", "suppliers", "customers", "loyalty", "reports"],
  },
  restaurant: {
    key: "restaurant",
    label: "Restaurant / Cafe / Bakery",
    category: "food_hospitality",
    description: "Dine-in tables, kitchen tickets, POS, and ingredient inventory.",
    defaultApps: ["products", "inventory", "pos", "tables_kitchen", "purchases", "suppliers", "expenses", "reports"],
  },
  hotel: {
    key: "hotel",
    label: "Hotel & Resort",
    category: "food_hospitality",
    description: "Bookings, guest management, services, POS, and billing.",
    defaultApps: ["services", "bookings", "customers", "pos", "invoices", "expenses", "hrm", "reports"],
  },
  salon_spa: {
    key: "salon_spa",
    label: "Salon, Spa & Wellness",
    category: "services",
    description: "Appointments, service menu, retail products, and loyalty.",
    defaultApps: ["services", "bookings", "products", "pos", "customers", "loyalty", "hrm", "reports"],
  },
  fitness: {
    key: "fitness",
    label: "Gym & Fitness Studio",
    category: "services",
    description: "Classes, trainer bookings, memberships, and billing.",
    defaultApps: ["services", "bookings", "customers", "invoices", "hrm", "expenses", "reports"],
  },
  repair_workshop: {
    key: "repair_workshop",
    label: "Auto / Repair Workshop",
    category: "services",
    description: "Job cards, bookings, spare parts stock, and invoicing.",
    defaultApps: ["services", "bookings", "projects", "products", "inventory", "customers", "invoices", "reports"],
  },
  agency: {
    key: "agency",
    label: "Agency / Consulting / IT Services",
    category: "services",
    description: "Client CRM, projects, service billing, and accounting.",
    defaultApps: ["services", "projects", "crm", "customers", "invoices", "expenses", "accounting", "reports"],
  },
  field_service: {
    key: "field_service",
    label: "Cleaning & Field Services",
    category: "services",
    description: "On-site bookings, dispatch, staff scheduling, and invoices.",
    defaultApps: ["services", "bookings", "shipments", "customers", "invoices", "hrm", "reports"],
  },
  pharmacy: {
    key: "pharmacy",
    label: "Pharmacy / Medical Store",
    category: "healthcare",
    description: "Medicine stock, POS counter, suppliers, and purchases.",
    defaultApps: ["products", "inventory", "pos", "suppliers", "purchases", "customers", "invoices", "reports"],
  },
  clinic: {
    key: "clinic",
    label: "Clinic & Healthcare",
    category: "healthcare",
    description: "Patient appointments, services, billing, and staff schedules.",
    defaultApps: ["services", "bookings", "customers", "invoices", "expenses", "hrm", "reports"],
  },
  education: {
    key: "education",
    label: "School / Coaching / Training Center",
    category: "education",
    description: "Courses, schedules, student records, and fee invoicing.",
    defaultApps: ["services", "bookings", "customers", "invoices", "hrm", "expenses", "reports"],
  },
  manufacturing: {
    key: "manufacturing",
    label: "Manufacturing / Factory",
    category: "production_logistics",
    description: "BOM & production runs, raw stock, purchases, and accounting.",
    defaultApps: ["products", "inventory", "production", "suppliers", "purchases", "orders", "invoices", "accounting", "reports"],
  },
  logistics: {
    key: "logistics",
    label: "Logistics / Courier / Warehouse",
    category: "production_logistics",
    description: "Warehouse tracking, shipments, dispatch, and billing.",
    defaultApps: ["inventory", "orders", "shipments", "customers", "invoices", "expenses", "reports"],
  },
  real_estate: {
    key: "real_estate",
    label: "Real Estate & Construction",
    category: "production_logistics",
    description: "Projects, leads CRM, contracts, invoices, and expenses.",
    defaultApps: ["projects", "crm", "customers", "invoices", "expenses", "accounting", "reports"],
  },
  other: {
    key: "other",
    label: "Other / Custom Business",
    category: "other",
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
  ).map(([category, label]) => ({
    category,
    label,
    types: allTypes.filter((item) => item.category === category),
  }));
}
