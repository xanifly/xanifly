import { Model, XQL } from "xansql";
import { BranchSchema, OrganizationSchema } from "xanos/db";

export type ConversationChannel =
  | "web"
  | "whatsapp"
  | "messenger"
  | "instagram"
  | "telegram"
  | "sms"
  | "call";

export type ConversationStatus = "open" | "pending" | "resolved";

class ChatConversationSchema extends Model {
  table = "chat_conversations";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    branch: XQL.one(BranchSchema).onDelete("CASCADE").index(),
    channel: XQL.enum([
      "web",
      "whatsapp",
      "messenger",
      "instagram",
      "telegram",
      "sms",
      "call",
    ] as const)
      .default("web")
      .index(),
    sourceId: XQL.string(120).nullable().index(), // e.g. FB Page ID, WhatsApp phone_number_id, SIP DID
    sourceLabel: XQL.string(120).nullable(), // e.g. FB Page name, SIP number
    sourceAvatar: XQL.string(1000).nullable(), // e.g. FB Page logo URL
    contactName: XQL.string(160),
    contactAvatar: XQL.string(1000).nullable(),
    contactHandle: XQL.string(160).nullable(), // @username, email, guest id
    contactPhone: XQL.string(60).nullable(),
    customerId: XQL.number().int().nullable().index(), // optional soft link to @xanos/customers
    assignedUserId: XQL.number().int().nullable().index(),
    assignedUserName: XQL.string(120).nullable(),
    status: XQL.enum(["open", "pending", "resolved"] as const)
      .default("open")
      .index(),
    aiEnabled: XQL.boolean().default(true),
    aiPausedUntil: XQL.date().nullable(),
    isBlocked: XQL.boolean().default(false).index(),
    blockedAt: XQL.date().nullable(),
    unreadCount: XQL.number().int().default(0),
    lastMessagePreview: XQL.string(250).nullable(),
    lastMessageAt: XQL.date().nullable().index(),
    customerReadAt: XQL.date().nullable(),
    notes: XQL.string(2000).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ChatConversationSchema;
