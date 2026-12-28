# Utilities (`xanos/utils`)

Shared pure utility helpers used across core and apps.

**Import:**
- `import { cn, orgBranchHref, extractRelationId, extractOwnerId, ... } from "xanos";`
- Same exports available from `xanos/utils`.

## Exports

| Export | Signature | Description |
| --- | --- | --- |
| `ACTIVE_CARD_RING_CLASS` | `string` | `"border-ring shadow-xs ring-[3px] ring-ring/50"` — standard active card highlight ring. |
| `cn` | `(...inputs: ClassValue[]) => string` | `clsx` + `tailwind-merge` class combiner. |
| `orgBranchHref` | `(orgOid: string, branchBid: string) => string` | Returns URL-encoded `/${orgOid}/${branchBid}`. |
| `extractRelationId` | `(rawValue: unknown) => number` | Safely extracts numeric ID from either a populated relation object (`{ id }`) or a raw scalar ID. |
| `extractOwnerId` | `(rawOwner: unknown) => number` | Alias for `extractRelationId`. |
| `normalizeCategoryKey` | `(raw?: string \| null) => string` | Trims/lowercases category key, falling back to `"other"`. |
| `formatCategoryLabel` | `(raw, labels) => string` | Looks up display label or title-cases the key. |
| `collectCategoryTabs` | `(items, labels, preferredOrder) => Array<{ key, label }>` | Collects unique category tabs ordered by `preferredOrder`, alphabetical extras, and `"other"` last. |
