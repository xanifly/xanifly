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
| `products:category` | — | Create or edit a category |
| `products:brand` | — | Create or edit a brand |
| `products:attribute` | — | Create or edit a variant attribute |
| `products:unit` | — | Create or edit a measurement unit |

```ts
import { Drawer } from "xanos";

Drawer.open("products:category", { categories }, {
  title: "New Category",
  onSuccess: (saved) => reload(),
});
```
