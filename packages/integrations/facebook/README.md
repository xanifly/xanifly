# `@xanos/facebook` — Facebook Page Integration

Connects Facebook Pages to handle Messenger messages and Page webhook events.

## Exports
- `@xanos/facebook` / `./config` — `IntegrationConfig`
- `@xanos/facebook/db` — Database re-export
- `@xanos/facebook/events` — `Facebook` typed event bus (`message`, `change`)

## One-Way Event Pattern
This integration **never imports any app**. After verifying Meta's HMAC signature and resolving `organization` + `branch` from `organization_integrations.identifier` (`page_id`), `webhook.ts` emits typed events:

```ts
import { Facebook } from "@xanos/facebook/events";

Facebook.on("message", async (msg) => {
  // msg: { orgId, branchId, integrationId, pageId, senderId, recipientId, text, timestamp, raw }
});

Facebook.on("change", async (change) => {
  // change: { orgId, branchId, integrationId, pageId, field, value, raw }
});
```
