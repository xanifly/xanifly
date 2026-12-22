import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";
import ChatConversationSchema from "./ChatConversationSchema";

export type MessageDirection = "inbound" | "outbound";
export type MessageSenderType = "customer" | "agent" | "ai" | "system";
export type MessageType =
  | "text"
  | "call_log"
  | "image"
  | "file"
  | "order_card"
  | "product_card";

class ChatMessageSchema extends Model {
  table = "chat_messages";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    conversation: XQL.one(ChatConversationSchema).onDelete("CASCADE").index(),
    direction: XQL.enum(["inbound", "outbound"] as const).default("inbound"),
    senderType: XQL.enum(["customer", "agent", "ai", "system"] as const).default(
      "customer",
    ),
    senderName: XQL.string(120).nullable(),
    type: XQL.enum([
      "text",
      "call_log",
      "image",
      "file",
      "order_card",
      "product_card",
    ] as const)
      .default("text")
      .index(),
    body: XQL.string(4000).nullable(),
    attachmentUrl: XQL.string(2000).nullable(),
    metaJson: XQL.string(4000).nullable(), // JSON: call duration/status, order/product details
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ChatMessageSchema;
