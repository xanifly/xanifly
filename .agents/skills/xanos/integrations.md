# Integrations & EventBus Architecture

Complete guide to `packages/integrations/*`, `xanos/integrations`, webhooks, and the one-way `createEventBus` pattern.

## 1. Golden Rule: One-Way Dependency
**Integrations NEVER import Apps.**
- Integration (`packages/integrations/<id>/events.ts`) creates & exports a typed `EventBus` via `createEventBus("<id>")` and emits events when webhooks/callbacks arrive.
- App (`packages/apps/<appId>/server.ts`) imports the integration bus and subscribes with `.on(...)` (idempotent guard).
- Root `/server.ts` imports each app's server module once on startup:
  ```ts
  import { serve } from "xanos/server";
  import "@xanos/chat/server";
  import "@xanos/social/server";
  await serve();
  ```
- EventBus is stored on `globalThis.__XANOS_EVENT_BUSES__` so emitters and listeners survive SSR chunking and HMR reloads.
- `emit(event, payload)` runs listeners sequentially with error isolation (a failing app listener never breaks a webhook response or other apps).

---

## 2. All 33 Registered Integrations (`packages/integrations/`)

| Category | Packages |
| --- | --- |
| **`messaging`** (9) | `facebook`, `instagram`, `whatsapp`, `telegram`, `live-chat`, `tiktok`, `sms-gateway`, `email`, `resend` |
| **`voice`** (1) | `pbx` |
| **`payment`** (10) | `bkash`, `nagad`, `sslcommerz`, `aamarpay`, `cod`, `stripe`, `paypal`, `razorpay`, `square`, `paddle` |
| **`shipping`** (12) | `pathao`, `steadfast`, `redx`, `ecourier`, `paperfly`, `dhl`, `fedex`, `ups`, `aramex`, `easypost`, `shippo`, `manual-courier` |
| **`webhook`** (1) | `custom-webhook` |

Categories supported by `INTEGRATION_CATEGORY_LABELS`: `messaging`, `voice`, `payment`, `shipping`, `ai`, `analytics`, `storage`, `webhook`, `other`.

### Active App → Integration Subscriptions
- **`@xanos/chat`** (`chat/server.ts` & `chat/actions.ts`): subscribes to `Facebook`, `Instagram`, `WhatsApp`, `Telegram`, `LiveChat` (incoming messages, read/delivery status) and calls outbound helpers (`sendFacebookMessage`, `sendInstagramMessage`, `sendWhatsAppMessage`, `sendTelegramMessage`, `pushLiveChatReply`, typing indicators).
- **`@xanos/social`** (`social/server.ts` & `social/actions.ts`): subscribes to `Facebook.on("change", ...)` for Page feed comments.

---

## 3. `IntegrationConfig` (`packages/xanos/src/types/integration.ts`)
Each `packages/integrations/<id>/config.ts` exports a default `IntegrationConfig`:
```ts
import type { IntegrationConfig } from "xanos";

const config: IntegrationConfig = {
  type: "integration",
  id: "my-provider",
  name: "My Provider",
  description: "Short catalog description.",
  category: "payment", // messaging | voice | payment | shipping | ai | analytics | storage | webhook | other
  icon: "my-provider", // string key or React logo component
  color: "#1877f2",
  badge: "Popular",    // optional: "Popular" | "Beta"
  order: 10,
  requirements: ["API Key", "Webhook URL"],
  onGetStarted({ integration, org, branch, scrollToConfig, navigate }) {
    // Either redirect to OAuth connect route:
    // window.location.href = `/api/integrations/my-provider/connect?org=${org.oid}&branch=${branch.bid}`;
    // Or dispatch connect modal event (pattern used by bkash, pathao, etc.):
    window.dispatchEvent(new CustomEvent("xanos:my-provider:connect"));
  },
  ai: {
    // Channel-scoped AI system prompts & tools (only loaded on this channel)
    system: [{ title: "...", scope: "customer", prompt: "..." }],
    tools: [...],
  },
};
export default config;
```

---

## 4. Registry & DB Persistence (`xanos/integrations`)
Backed by `OrganizationIntegrationModel` (`organization_integrations` table — supports multi-account/branch connections, `sandbox` flag, `identifier` uniqueness per org/integration, `logo`, JSON `config`, `status`, `connectedBy`).

| Export | Description |
| --- | --- |
| `getRegisteredIntegrations()` | Returns all discovered `IntegrationConfig[]` sorted by `order` |
| `findIntegration(id)` | Looks up integration config by ID (normalizes `_` ↔ `-`) |
| `getIntegrationCategoryLabel(category?)` | Formats category label |
| `getIntegrationCategoryTabs(items)` | Builds ordered category filter tabs |
| `integrationsCatalogHref(orgOid, branchBid)` | `/:org/:branch/settings/integrations` |
| `integrationHref(orgOid, branchBid, id)` | `/:org/:branch/settings/integrations/:id` |
| `resolveBranchNumericId(branchId?)` | Converts `"all"` / empty → `null`, else numeric ID |
| `fetchOrgIntegrations(orgId, { integration? })` | Loads `ConnectedIntegrationConfig[]` for an org |
| `saveOrgIntegration(orgId, entry, connectedBy?)` | Creates or updates connection (validates duplicate `identifier`) |
| `disconnectOrgIntegration(connectionId)` | Removes connection record |

```ts
type ConnectedIntegrationConfig = {
  id?: number;
  integrationId: string;
  label: string;
  logo?: string | null;
  logoFile?: File | null;
  identifier: string;
  branchId: string; // numeric string or "all"
  sandbox?: boolean;
  config: Record<string, string>;
};
```

---

## 5. Package Layout for an Integration
```text
packages/integrations/<id>/
  package.json   # name: "@xanos/<id>", exports: ".", "./config", "./db", "./events"
  config.ts      # IntegrationConfig
  db.ts          # Optional integration-specific models (if needed)
  events.ts      # Typed EventBus (`createEventBus("<id>")`) + outbound API helpers
  client.ts      # Optional provider HTTP client (sandbox vs production base URL, token grant)
  webhook.ts     # Optional shared webhook handler/verifier
  api/           # HTTP endpoints (OAuth connect/callback, webhook receiver, IPN)
  pages/         # Settings / connect UI mounted under settings/integrations/<id>
  public/        # Optional public assets
```

### Integration `events.ts` Pattern
```ts
import { createEventBus } from "xanos/server";

export interface MyProviderEvents {
  payment: { orgId: number | null; status: "completed" | "failed"; trxID: string | null; raw: Record<string, any> };
}

export const MyProvider = createEventBus<MyProviderEvents>("my-provider");
// Inside webhook/IPN route:
await MyProvider.emit("payment", event);
```
Remember to add `"@xanos/<id>": "*"` in root `/package.json` and symlink `node_modules/@xanos/<id>` → `../../packages/integrations/<id>`.
