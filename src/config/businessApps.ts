export const BUSINESS_TYPE_CATEGORIES = {
  commerce_retail: "Commerce & Retail",
  food_health_hospitality: "Food, Health & Hospitality",
  services_education: "Services & Education",
  industry_operations: "Industry, Logistics & Other",
} as const;

export type BusinessTypeCategory = keyof typeof BUSINESS_TYPE_CATEGORIES;

export type BusinessTypeDefinition = {
  key: string;
  label: string;
  category: BusinessTypeCategory;
  description: string;
  keywords: readonly string[];
  /** Core apps always active for this business type that cannot be deactivated. */
  apps: readonly string[];
};

export const BUSINESS_TYPES = {
  retail_ecommerce: {
    key: "retail_ecommerce",
    label: "Retail & E-commerce",
    category: "commerce_retail",
    description: "General shops, supermarkets, and online stores.",
    keywords: ["shop", "store", "mart", "supermarket", "online", "ecommerce", "grocery", "retail"],
    apps: ["products", "inventory", "orders"],
  },
  fashion_lifestyle: {
    key: "fashion_lifestyle",
    label: "Fashion & Lifestyle",
    category: "commerce_retail",
    description: "Clothing, boutiques, footwear, bags, and accessories.",
    keywords: ["apparel", "boutique", "clothing", "garments", "shoes", "jewelry", "lifestyle", "fashion"],
    apps: ["products", "inventory", "pos", "orders"],
  },
  electronics_tech: {
    key: "electronics_tech",
    label: "Electronics & Technology",
    category: "commerce_retail",
    description: "Mobile shops, computers, appliances, and tech repair.",
    keywords: ["mobile", "laptop", "computer", "gadget", "hardware", "repair", "it", "electronics"],
    apps: ["products", "inventory", "pos", "invoices"],
  },
  home_living: {
    key: "home_living",
    label: "Home & Living",
    category: "commerce_retail",
    description: "Furniture, home decor, kitchenware, and hardware stores.",
    keywords: ["furniture", "decor", "kitchen", "interior", "paint", "sanitary", "home", "hardware"],
    apps: ["products", "inventory", "orders", "pos"],
  },
  wholesale_distribution: {
    key: "wholesale_distribution",
    label: "Wholesale & Distribution",
    category: "commerce_retail",
    description: "B2B bulk trading, dealers, suppliers, and distribution.",
    keywords: ["b2b", "dealer", "distributor", "bulk", "trading", "importer", "wholesale"],
    apps: ["products", "inventory", "orders", "suppliers"],
  },
  food_beverage: {
    key: "food_beverage",
    label: "Food & Beverage",
    category: "food_health_hospitality",
    description: "Restaurants, cafes, bakeries, cloud kitchens, and catering.",
    keywords: ["restaurant", "cafe", "bakery", "coffee", "fast food", "catering", "dining", "food"],
    apps: ["products", "pos", "orders"],
  },
  health_beauty: {
    key: "health_beauty",
    label: "Health & Beauty",
    category: "food_health_hospitality",
    description: "Salons, spas, cosmetics, pharmacies, clinics, and wellness.",
    keywords: ["salon", "spa", "parlor", "cosmetics", "skincare", "pharmacy", "medical", "clinic", "doctor", "fitness", "gym", "wellness"],
    apps: ["products", "inventory", "pos", "customers"],
  },
  travel_hospitality: {
    key: "travel_hospitality",
    label: "Travel & Hospitality",
    category: "food_health_hospitality",
    description: "Hotels, resorts, tour operators, ticketing, and travel agencies.",
    keywords: ["hotel", "resort", "tour", "travel", "ticket", "visa", "hospitality", "guest house"],
    apps: ["bookings", "customers", "invoices"],
  },
  professional_services: {
    key: "professional_services",
    label: "Professional Services",
    category: "services_education",
    description: "Agencies, IT software, consulting, legal, and accounting firms.",
    keywords: ["agency", "software", "consulting", "marketing", "design", "law", "legal", "tax", "freelance", "services"],
    apps: ["services", "customers", "invoices"],
  },
  education_training: {
    key: "education_training",
    label: "Education & Training",
    category: "services_education",
    description: "Schools, coaching centers, academies, and training institutes.",
    keywords: ["school", "college", "coaching", "tuition", "academy", "course", "institute", "training"],
    apps: ["services", "customers", "invoices"],
  },
  manufacturing_production: {
    key: "manufacturing_production",
    label: "Manufacturing & Production",
    category: "industry_operations",
    description: "Factories, workshops, garment manufacturing, and assembly.",
    keywords: ["factory", "mill", "workshop", "garments", "production", "assembly", "industry"],
    apps: ["products", "inventory", "suppliers"],
  },
  construction_real_estate: {
    key: "construction_real_estate",
    label: "Construction & Real Estate",
    category: "industry_operations",
    description: "Developers, contractors, builders, and property management.",
    keywords: ["developer", "real estate", "builder", "contractor", "property", "apartment", "engineering", "construction"],
    apps: ["customers", "invoices", "expenses"],
  },
  transportation_logistics: {
    key: "transportation_logistics",
    label: "Transportation & Logistics",
    category: "industry_operations",
    description: "Couriers, freight, fleet operations, cargo, and warehousing.",
    keywords: ["courier", "delivery", "parcel", "cargo", "freight", "truck", "fleet", "warehouse", "shipping", "logistics"],
    apps: ["inventory", "orders", "customers"],
  },
  agriculture_farming: {
    key: "agriculture_farming",
    label: "Agriculture & Farming",
    category: "industry_operations",
    description: "Agro farms, dairy, poultry, fisheries, seeds, and feed.",
    keywords: ["agro", "farm", "dairy", "poultry", "fisheries", "hatchery", "nursery", "seeds", "crop", "agriculture"],
    apps: ["products", "inventory", "expenses"],
  },
  other: {
    key: "other",
    label: "Other",
    category: "industry_operations",
    description: "Start with core tools and install the exact apps you need.",
    keywords: ["custom", "general", "nonprofit", "association", "other"],
    apps: ["customers", "invoices"],
  },
} as const satisfies Record<string, BusinessTypeDefinition>;

export type BusinessTypeKey = keyof typeof BUSINESS_TYPES;

export const DEFAULT_BUSINESS_TYPE: BusinessTypeKey = "retail_ecommerce";

const LEGACY_BUSINESS_TYPE_MAP: Record<string, BusinessTypeKey> = {
  retail_store: "retail_ecommerce",
  wholesale: "wholesale_distribution",
  ecommerce: "retail_ecommerce",
  restaurant: "food_beverage",
  salon_spa: "health_beauty",
  pharmacy: "health_beauty",
  clinic: "health_beauty",
  agency: "professional_services",
  education: "education_training",
  manufacturing: "manufacturing_production",
  logistics: "transportation_logistics",
};

export function resolveBusinessTypeKey(
  value: string,
): BusinessTypeKey | undefined {
  if (value in BUSINESS_TYPES) return value as BusinessTypeKey;
  return LEGACY_BUSINESS_TYPE_MAP[value];
}

export function isValidBusinessType(value: string): value is BusinessTypeKey {
  return resolveBusinessTypeKey(value) !== undefined;
}

export function getBusinessTypeDefinition(
  value: string,
): BusinessTypeDefinition | undefined {
  const key = resolveBusinessTypeKey(value);
  return key ? BUSINESS_TYPES[key] : undefined;
}

export function getRequiredAppIdsForBusinessType(
  type: string,
): readonly string[] {
  const key = resolveBusinessTypeKey(type);
  if (!key) return [];
  return BUSINESS_TYPES[key].apps;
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
