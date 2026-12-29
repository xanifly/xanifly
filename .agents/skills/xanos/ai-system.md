# AI System (`workspace-ai`, `customer-ai`, `rich-ui-tools`, `xanos-ai`)

Reference for all three AI layers in `packages/xanos/`.

## 1. Layer Overview
| Layer | Import | Purpose |
| --- | --- | --- |
| **Workspace AI** | `xanos/ai` / `xanos/workspace-ai` | Internal staff/owner AI assistant (`AiOrbOverlay` — voice & chat). Auto-discovers installed apps' `config.ai` (models, navigation, drawer actions, prompts, tools). |
| **Customer AI** | `xanos/customer-ai` | Customer-facing autonomous agent used by `chat/server.ts` for Messenger, Instagram, WhatsApp, Telegram, and Live Chat replies. |
| **Rich UI Tools** | `xanos/rich-ui-tools` | Channel-agnostic rich message tools attached to messaging integrations (`quickRepliesTool`, `cardsTool`, `buttonsTool`, `receiptTool`). |
| **Xanos AI SDK** | `xanos/xanos-ai` / `xanos/xanos-ai/serve` | Underlying multi-provider AI runtime (`gemini` / `openai` / `openrouter`), realtime voice/token controller, and confirmation previews. |

---

## 2. Declarative `AppAiConfig` (in `config.ts`)
Both **Apps** and **Integrations** can define `ai?: AppAiConfig`:
```ts
ai: {
  models: { MyModel }, // Xansql models exposed for safe AI querying
  navigate: [
    { name: "my_app_home", url: "/my_app", description: "Open overview" },
  ],
  actions: [
    {
      name: "create_item",
      description: "Open creation drawer.",
      drawer: "my_app:create",
      parameters: { type: "object", properties: { title: { type: "string", description: "..." } } },
    },
  ],
  system: [
    {
      title: "Channel / Domain Rules",
      scope: "workspace", // "workspace" | "customer" | "both"
      prompt: "Instructions injected dynamically only when this app/integration is active.",
    },
  ],
  tools: [/* optional custom AiToolDefinition[] */],
}
```
- **Integration-scoped AI:** Prompts/tools inside `packages/integrations/<id>/config.ts` (`scope: "customer"`) are loaded **only** on that channel (e.g., Facebook Messenger Rich UI tools).

---

## 3. Workspace AI Exports & Helpers (`xanos/workspace-ai`)
- `coreAiTools` — built-in core tools
- `canAccessApp`, `collectAppAiCatalog`, `findAiTool`, `getAiToolsForRole`, `serializeAiToolSpecs` — permission-aware tool filtering
- `XANSQL_AI_GUIDE` — safe Xansql query guidance prompt
- `buildAiDateContextPrompt`, `getDhakaDayRange`, `getDhakaMonthRange` — Asia/Dhaka timezone date helpers
- `AiToolAction` types: `navigate`, `open_drawer`, `show_card` (`stat` / `list` / `picker`), `end_call`, `cards`
- `AiPendingConfirmation`: `{ toolName, title, description, args, preview?: XanosAIConfirmPreview | null }`
- `OrgAiSettings`: `enabled`, `provider` (`"gemini" | "openai" | "openrouter"`), `apiKey`, `model`, `name`, `language` (`"auto" | "en" | "bn"`), `tone` (`"professional" | "friendly" | "concise"`), `greeting`, `instructions`, `trustedOwnerPhones`, `voiceEnabled`, `useProductCatalog`, `useOrderLookup`, `useBranchInfo`, `knowledgeNotes`, `replyMode` (`"auto" | "business_hours" | "draft"`), `activeChannels`, `handoffRule`

## 4. Customer AI (`xanos/customer-ai`)
- Exports: `customerAI`, `runCustomerAI`, `RunCustomerAIInput`.
- Used in `packages/apps/chat/server.ts` on incoming social/web messages when AI auto-reply is enabled (with human handoff toggle per conversation).

## 5. System AI DB Models (`xanos/db`)
- `AiTaskModel`, `AiMessageModel`, `AiMemoryModel` (under `packages/xanos/src/db/schemas/system/`).
