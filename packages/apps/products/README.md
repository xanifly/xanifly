# `@xanos/products` — Products App

Product catalog, variants, SKUs, barcodes, categories, brands, attributes, units, and scannable Code 128B barcode label printing.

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
| `/:org/:branch/products/labels` | `pages/labels/page.tsx` | Scannable Code 128B barcode label generator & print sheet |
| `/:org/:branch/products/categories` | `pages/categories/page.tsx` | Hierarchical product categories |
| `/:org/:branch/products/brands` | `pages/brands/page.tsx` | Product brands |
| `/:org/:branch/products/attributes` | `pages/attributes/page.tsx` | Reusable variant attributes |
| `/:org/:branch/products/units` | `pages/units/page.tsx` | Measurement units & decimal flags |
| `/:org/:branch/products/ratings` | `pages/ratings/page.tsx` | Product quality & customer reviews (shown when `ratings` is installed) |
| `/:org/:branch/products/settings` | `pages/settings/page.tsx` | SKU prefix, default tax, stock alerts & barcode label size (`edit` permission) |

## Database Models & Schemas

- `ProductModel` (`schemas/ProductSchema.ts`)
- `ProductVariantModel` (`schemas/ProductVariantSchema.ts`)
- `ProductCategoryModel` (`schemas/ProductCategorySchema.ts`)
- `ProductBrandModel` (`schemas/ProductBrandSchema.ts`)
- `ProductAttributeModel` (`schemas/ProductAttributeSchema.ts`)
- `ProductUnitModel` (`schemas/ProductUnitSchema.ts`)

## Key Utilities (`lib/`)

- `code128.ts` — Zero-dependency Code 128B barcode SVG pattern encoder
- `catalogData.ts` — Catalog bundle, metadata & paginated product queries
- `productUtils.ts` — Row mappers, slugify, and option helpers

## Permissions

- `view` — View catalog
- `create` — Create products and metadata
- `edit` — Edit products and metadata
- `delete` — Delete products and metadata
- `view_cost` — View cost price and profit margins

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

- **Reusable Catalog (`ProductSchema`)**: `sourceApp` (default `"products"`) and extensible `productType` (`"physical" | "digital" | "service" | "course" | "membership"`).
- **Ratings (`apps.ratings`)**: Exposes `entityType: "product"` target loader in `config.ts`.
- **AI Tools (`config.ts`)**: `products.search_catalog` (cards + quick-reply variants) and `products.match_by_image` (hybrid visual product matching).

```ts
import { Drawer } from "xanos";

Drawer.open("products:category", { categories }, {
  title: "New Category",
  onSuccess: (saved) => reload(),
});
```
