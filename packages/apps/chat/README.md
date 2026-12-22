# `@xanos/chat` — Unified Omnichannel Chat App

> **Status: Core App Complete — External Integrations & AI Setup Pending**  
> The database schemas, 3-column Unified Inbox UI, Call Logs, Quick Replies, AI Auto-Reply/Handoff toggle, and Web Chat Widget embed settings are ready. Live webhooks (WhatsApp, Messenger, Instagram), SIP Trunk calling/SMS, embed widget script delivery, and LLM provider connections will be wired up in the next integration phase.

Unified inbox for **Web Chat**, **WhatsApp**, **Facebook Messenger**, **Instagram**, **SMS**, and **SIP Trunk Calls** with **AI Auto-Reply & Human Handoff** and cross-app quick actions (`orders:create`, `customers:create`).

## Exports
- `@xanos/chat` / `./config` — `AppConfig`
- `@xanos/chat/db` — `ChatChannelModel`, `ChatConversationModel`, `ChatMessageModel`, `ChatCannedReplyModel`
- `@xanos/chat/permission` — `chatPermission` (`view`, `reply`, `manage`, `delete`)

## Global Drawers (`Drawer.open`)
All drawers are pure-content global drawers registered via `chatDrawers`:
- `chat:new_conversation` — Start a conversation or simulate an incoming social chat, web message, or call
- `chat:canned_reply` — Create/edit `/slash` quick reply templates
- `chat:log_call` — Place/log channel-native outbound calls (WhatsApp, Messenger, SIP Trunk)

## Realtime (`Socket` from `xanos`)
- Joins `chat:inbox` and active `chat:conv:<id>` rooms (org scoping handled automatically by `<SocketHost />`).
- Broadcasts & listens to `chat:message_new` and `chat:conversation_updated` on send, AI toggle, status change, call log, create, and delete.
- Shows live connection status dot in the inbox header.

## Server Integration Listeners (`@xanos/chat/server`)
- Subscribes to `@xanos/facebook/events` (`Facebook.on("message", ...)`) using one-way dependency (**App → Integration**).
- Incoming webhook messages are saved to `chat_conversations` & `chat_messages`, then pushed live to connected org browsers via `SocketServer.emitToOrg(...)`.
- Imported once in root `server.ts` (`import "@xanos/chat/server";`).

## Routes
- `/:org/:branch/chat` — 3-column Unified Inbox (conversations, message/call timeline, AI On/Off handoff, contact info & quick actions)
- `/:org/:branch/chat/calls` — Unified Call Logs & KPI summary
- `/:org/:branch/chat/canned-replies` — Reusable quick reply templates
- `/:org/:branch/chat/channels` — Channels status, Web Chat Widget customizer & `<script>` embed code, AI readiness settings
