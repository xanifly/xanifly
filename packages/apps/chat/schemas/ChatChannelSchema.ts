import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

export type ChatChannelType =
  | "web"
  | "whatsapp"
  | "messenger"
  | "instagram"
  | "sms"
  | "call";

export type ChatChannelStatus = "active" | "ready" | "disconnected";

class ChatChannelSchema extends Model {
  table = "chat_channels";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    type: XQL.enum([
      "web",
      "whatsapp",
      "messenger",
      "instagram",
      "sms",
      "call",
    ] as const)
      .default("web")
      .index(),
    name: XQL.string(120),
    identifier: XQL.string(160).nullable(), // page ID, phone number, widget key
    status: XQL.enum(["active", "ready", "disconnected"] as const)
      .default("ready")
      .index(),
    aiAutoReply: XQL.boolean().default(true),
    configJson: XQL.string(4000).nullable(), // theme color, welcome message, allowed domains, etc.
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ChatChannelSchema;
