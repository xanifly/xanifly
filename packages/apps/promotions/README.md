# `@xanos/promotions` — Promotions App

> **Status: Incomplete (Planned for Future)**  
> This app is not yet complete and needs to be finished in a future update.

Discount coupons & promo codes with percentage/flat values, minimum spend rules, usage caps, and expiry dates.

## Exports
- `@xanos/promotions` / `./config` — `AppConfig`
- `@xanos/promotions/db` — `CouponModel`
- `@xanos/promotions/permission` — `promotionsPermission` (`view`, `manage`, `delete`)

## Global Drawers (`Drawer.open`)
- `promotions:coupon` — Create or edit a promo coupon

## Routes
- `/:org/:branch/promotions` — Coupons & offers list
