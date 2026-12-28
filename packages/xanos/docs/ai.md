# AI APIs (`workspace-ai`, `customer-ai`, `xanos-ai`)

Core AI tooling, customer-facing agents, and real-time AI runtime.

## 1. Workspace AI (`xanos/workspace-ai` / `xanos/ai`)

Exports:
- `coreAiTools` — Built-in workspace tools.
- `canAccessApp`, `collectAppAiCatalog`, `findAiTool`, `getAiToolsForRole`, `serializeAiToolSpecs` — Tool registry and permission-aware filtering.
- `XANSQL_AI_GUIDE` — Prompt guide for safe Xansql querying.
- `buildAiDateContextPrompt`, `getDhakaDayRange`, `getDhakaMonthRange` — Asia/Dhaka date range helpers.
- Types: `AiPendingConfirmation`, `AiProvider`, `AiRole`, `AiRunResponse`, `AiToolAction`, `AiToolContext`, `AiToolDefinition`, `AiToolParameterSchema`, `AiToolResult`, `AiToolScope`, `AiUiCard`, `AiUiCardItem`, `AiUiCardStat`, `AppAiActionItem`, `AppAiConfig`, `AppAiNavigateItem`, `OrgAiSettings`.

## 2. Customer AI (`xanos/customer-ai`)

Exports:
- `customerAI`
- `runCustomerAI`
- Type: `RunCustomerAIInput`

Rich UI tools are exported separately from **`xanos/rich-ui-tools`**.

## 3. Xanos AI SDK (`xanos/xanos-ai` / `xanos/xanos-ai/serve`)

Exports:
- `XanosAI`
- `getXanosAIRegistry`
- Types: `XanosAIConfig`, `XanosAIConfirmPreview`, `XanosAIConfirmPreviewField`, `XanosAIConfirmPreviewItem`, `XanosAIHistoryMessage`, `XanosAIMediaAttachment`, `XanosAIMemory`, `XanosAIProvider`, `XanosAIRealtimeController`, `XanosAIRealtimeOptions`, `XanosAIRealtimeStatus`, `XanosAIResponse`, `XanosAIRoomInfo`, `XanosAIRuntimeConfig`, `XanosAITokenResult`, `XanosAITool`, `XanosAIToolParameterSchema`, `XanosAIToolResult`.
