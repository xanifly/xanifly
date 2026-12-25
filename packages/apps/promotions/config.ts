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
    system: [
      {
        title: "Coupons & Discounts",
        scope: "both",
        prompt: `
- When a user or customer mentions a promo/coupon code, call \`promotions.check_coupon\` (pass \`orderAmount\` if known) to verify eligibility, expiry, usage limit, and exact discount.
- Never promise a discount without validating the coupon via the tool first.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "promotions.check_coupon",
        description:
          "Validate a discount/promo coupon code and calculate eligibility (status, date window, usage limit, minimum order amount).",
        scope: "both",
        parameters: {
          type: "object",
          properties: {
            code: { type: "string", description: "Coupon code (case-insensitive)." },
            orderAmount: {
              type: "number",
              description: "Optional order subtotal to check minOrderAmount and calculate exact discount.",
            },
          },
          required: ["code"],
        },
        async execute(args, ctx) {
          const code = String(args.code ?? "").trim().toUpperCase();
          if (!code) return { ok: false, message: "Coupon code is required." };
          const coupon: any = await CouponModel.findOne({
            where: {
              organization: ctx.orgId,
              code: { contains: code, mode: "insensitive" },
            },
          });
          if (!coupon) {
            return { ok: false, message: `Coupon "${code}" not found.` };
          }
          const now = Date.now();
          if (coupon.status !== "active") {
            return { ok: false, message: `Coupon "${coupon.code}" is inactive.` };
          }
          if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now) {
            return { ok: false, message: `Coupon "${coupon.code}" is not active yet.` };
          }
          if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < now) {
            return { ok: false, message: `Coupon "${coupon.code}" has expired.` };
          }
          if (
            coupon.usageLimit !== null &&
            coupon.usageLimit !== undefined &&
            Number(coupon.usedCount ?? 0) >= Number(coupon.usageLimit)
          ) {
            return { ok: false, message: `Coupon "${coupon.code}" usage limit has been reached.` };
          }
          const minOrder = Number(coupon.minOrderAmount ?? 0);
          const orderAmt = Number(args.orderAmount ?? 0);
          if (orderAmt > 0 && orderAmt < minOrder) {
            return {
              ok: false,
              message: `Minimum order amount for "${coupon.code}" is ${minOrder}.`,
              data: { code: coupon.code, minOrderAmount: minOrder },
            };
          }
          const val = Number(coupon.value ?? 0);
          const discount =
            orderAmt > 0
              ? coupon.type === "percent"
                ? Number(((orderAmt * val) / 100).toFixed(2))
                : Math.min(val, orderAmt)
              : null;
          return {
            ok: true,
            message: `Coupon "${coupon.code}" is valid (${coupon.type === "percent" ? `${val}% off` : `${val} off`}${discount !== null ? `, discount ${discount}` : ""}).`,
            data: {
              code: coupon.code,
              title: coupon.title,
              type: coupon.type,
              value: val,
              minOrderAmount: minOrder,
              discount,
            },
          };
        },
      },
    ],
  },
};

export default config;
