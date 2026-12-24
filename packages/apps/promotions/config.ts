import { TicketPercent } from "lucide-react";
import type { AppConfig } from "xanos";
import { PromotionsDocs } from "./docs";
import { promotionDrawers } from "./drawers";
import { promotionsPermission } from "./permission";
import { CouponModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "promotions",
  name: "Promotions",
  description: "Discount coupons, promo codes, and campaign offers.",
  icon: TicketPercent,
  color: "#f59e0b",
  category: "sales",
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
    "other",
  ],
  order: 55,
  appdocs: PromotionsDocs,
  onUninstall: {
    message:
      "Uninstalling Promotions will permanently delete all discount coupons and offers.",
    callback() {},
  },
  permissions: promotionsPermission,
  drawers: promotionDrawers,
  ai: {
    models: {
      CouponModel,
    },
    navigate: [
      { name: "promotions_overview", url: "/promotions", description: "Promotions and discount coupons page" },
    ],
    actions: [
      { name: "create_coupon", description: "Open the Promo Coupon creation drawer.", drawer: "promotions:coupon" },
    ],
  },
};

export default config;
