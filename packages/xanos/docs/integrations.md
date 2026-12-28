# Integrations (`xanos/integrations`)

Registry and database persistence helpers for third-party integrations (Facebook, Messenger, WhatsApp, Instagram, Telegram, SMS, PBX, etc.).

**Import:**
- `import { ... } from "xanos";`
- `import { ... } from "xanos/integrations";`

## Catalog & Routing Helpers

| Export | Description |
| --- | --- |
| `INTEGRATION_CATEGORY_LABELS` | Map of integration category keys to display labels. |
| `getIntegrationCategoryLabel(category?)` | Formats a category key into its label. |
| `getIntegrationCategoryTabs(items)` | Builds ordered category filter tabs. |
| `getRegisteredIntegrations()` | Returns all registered `IntegrationConfig[]`. |
| `findIntegration(id)` | Finds a single integration config by ID (or `null`). |
| `integrationsCatalogHref(orgOid, branchBid)` | Returns URL to the integrations catalog page. |
| `integrationHref(orgOid, branchBid, id)` | Returns URL to a specific integration's settings page. |

## Organization Connection Helpers

| Export | Description |
| --- | --- |
| `resolveBranchNumericId(branchId?)` | Safely resolves a numeric branch ID or returns `null`. |
| `fetchOrgIntegrations(orgId, integrationId?)` | Loads connected `organization_integrations` records for an org. |
| `saveOrgIntegration(...)` | Creates or updates an org integration connection (`ConnectedIntegrationConfig`). |
| `disconnectOrgIntegration(connectionId)` | Disconnects/removes a connection record by ID. |
