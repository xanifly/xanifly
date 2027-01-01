import { Flag, LayoutDashboard, ListFilter, Star } from "lucide-react";
import type { AppConfig } from "xanos";
import { ReviewModel } from "./db";
import { reviewsDrawers } from "./drawers";
import { reviewsPermission } from "./permission";
import { reviewsWidgets } from "./widgets";

const config: AppConfig = {
  type: "app",
  id: "reviews",
  name: "Reviews",
  description:
    "Universal reviews & feedback engine for customer satisfaction, employee performance, orders, and products.",
  icon: Star,
  color: "#f59e0b",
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
  order: 55,
  onUninstall: {
    message: "Uninstalling Reviews will remove access to all stored reviews.",
    callback() {},
  },
  permissions: reviewsPermission,
  drawers: reviewsDrawers,
  widgets: reviewsWidgets,
  contextMenu: [
    { label: "Overview", icon: LayoutDashboard, href: "/", permission: "view" },
    { label: "All Reviews", icon: ListFilter, href: "/list", permission: "view" },
    { label: "Needs Follow-up", icon: Flag, href: "/flagged", permission: "view" },
  ],
  ai: {
    models: {
      ReviewModel,
    },
    navigate: [
      { name: "reviews_overview", url: "/reviews", description: "Reviews overview & score breakdown" },
      { name: "reviews_all", url: "/reviews/list", description: "All reviews across every app" },
      { name: "reviews_flagged", url: "/reviews/flagged", description: "Flagged and low reviews needing follow-up" },
    ],
    actions: [
      {
        name: "create_review",
        description: "Open the Submit Review drawer.",
        drawer: "reviews:rate",
      },
    ],
  },
};

export default config;
