import { Flag, LayoutDashboard, ListFilter, Star } from "lucide-react";
import type { AppConfig } from "xanos";
import { RatingModel } from "./db";
import { ratingsDrawers } from "./drawers";
import { ratingsPermission } from "./permission";
import { ratingsWidgets } from "./widgets";

const config: AppConfig = {
  type: "app",
  id: "ratings",
  name: "Ratings",
  description:
    "Universal ratings & feedback engine for customer satisfaction, employee performance, orders, and products.",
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
    message: "Uninstalling Ratings will remove access to all stored ratings.",
    callback() {},
  },
  permissions: ratingsPermission,
  drawers: ratingsDrawers,
  widgets: ratingsWidgets,
  contextMenu: [
    { label: "Overview", icon: LayoutDashboard, href: "/", permission: "view" },
    { label: "All Ratings", icon: ListFilter, href: "/list", permission: "view" },
    { label: "Needs Follow-up", icon: Flag, href: "/flagged", permission: "view" },
  ],
  ai: {
    models: {
      RatingModel,
    },
    navigate: [
      { name: "ratings_overview", url: "/ratings", description: "Ratings overview & score breakdown" },
      { name: "ratings_all", url: "/ratings/list", description: "All ratings across every app" },
      { name: "ratings_flagged", url: "/ratings/flagged", description: "Flagged and low ratings needing follow-up" },
    ],
    actions: [
      {
        name: "create_rating",
        description: "Open the Submit Rating drawer.",
        drawer: "ratings:rate",
      },
    ],
  },
};

export default config;
