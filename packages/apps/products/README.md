# `@xanos/products` — Products App

Product catalog, variants, SKUs, barcodes, categories, brands, attributes, units, and CSV bulk import.

## Exports (`package.json`)

| Subpath | Source | Purpose |
| --- | --- | --- |
| `@xanos/products` / `./config` | `./config.ts` | `AppConfig` (permissions, drawers) |
| `@xanos/products/db` | `./db.ts` | Product catalog models and types |
| `@xanos/products/permission` | `./permission.ts` | `productsPermission` checker |

## Routes (`pages/`)

| Route | File | Description |
| --- | --- | --- |
| `/:org/:branch/products` | `pages/page.tsx` | Products overview & catalog health |
| `/:org/:branch/products/list` | `pages/list/page.tsx` | All products (`DataTable`) |
| `/:org/:branch/products/categories` | `pages/categories/page.tsx` | Hierarchical product categories |
| `/:org/:branch/products/brands` | `pages/brands/page.tsx` | Product brands |
| `/:org/:branch/products/attributes` | `pages/attributes/page.tsx` | Reusable variant attributes |
| `/:org/:branch/products/units` | `pages/units/page.tsx` | Measurement units & decimal flags |
| `/:org/:branch/products/import` | `pages/import/page.tsx` | Bulk CSV product import with preview & validation (`import` permission) |
| `/:org/:branch/products/reviews` | `pages/reviews/page.tsx` | Product quality & customer reviews (shown when `reviews` is installed) |
| `/:org/:branch/products/settings` | `pages/settings/page.tsx` | Product defaults, SKU prefix, unique SKU validation & default tax rate (`manage_settings` permission) |

## Database Models & Schemas

- `ProductModel` (`schemas/ProductSchema.ts`)
- `ProductVariantModel` (`schemas/ProductVariantSchema.ts`)
- `ProductCategoryModel` (`schemas/ProductCategorySchema.ts`)
- `ProductBrandModel` (`schemas/ProductBrandSchema.ts`)
- `ProductAttributeModel` (`schemas/ProductAttributeSchema.ts`)
- `ProductUnitModel` (`schemas/ProductUnitSchema.ts`)

## Key Utilities (`lib/`)

- `catalogData.ts` — Catalog bundle, metadata & paginated product queries
- `productImport.ts` — Zero-dependency CSV parser, validator, sample template & batch importer
- `productSettings.ts` — Org product defaults (`autoGenerateSku`, `uniqueSkuValidation`, `skuPrefix`, `defaultTaxRate`, `defaultProductType`, `defaultStatus`, `defaultUnitId`, `defaultTrackInventory`)
- `productUtils.ts` — Row mappers, slugify, and option helpers

*(Barcode label printing lives in `@xanos/inventory` at `/inventory/labels` so digital/service businesses don't see barcode tools.)*

## Permissions

- `view` — View catalog
- `create` — Create products and metadata
- `edit` — Edit products and metadata
- `delete` — Delete products and metadata
- `view_cost` — View cost price and profit margins
- `import` — Bulk import products from CSV
- `export` — Export catalog data
- `manage_settings` — Manage product settings

## Global Drawers (`Drawer.open(...)`)

All drawers are registered as pure content inside `xanos` core's `<DrawerHost />` (`drawers.tsx`):

| Action ID | Permission | Description |
| --- | --- | --- |
| `products:create` | `create` | Create (or duplicate) a product |
| `products:edit` | `edit` | Edit product & variants |
| `products:view` | — | Read-only product preview |
| `products:category` | `create` | Create or edit a category |
| `products:brand` | `create` | Create or edit a brand |
| `products:attribute` | `create` | Create or edit a variant attribute |
| `products:unit` | `create` | Create or edit a measurement unit |

## Dashboard Widgets (`widgets.tsx`)

- `catalog_kpi` — Active products KPI with total & draft counts (`1/4`)

## Cross-App & AI Integrations

- **Reviews (`apps.reviews`)**: Exposes `entityType: "product"` target loader in `config.ts`.
- **AI Tools (`config.ts`)**: `products.search_catalog` (cards + quick-reply variants) and `products.match_by_image` (hybrid visual product matching).

```ts
import { Drawer } from "xanos";

Drawer.open("products:category", { categories }, {
  title: "New Category",
  onSuccess: (saved) => reload(),
});
```
