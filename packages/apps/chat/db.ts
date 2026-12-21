import db from "xanos/db";
import ChatChannelSchema from "./schemas/ChatChannelSchema";
import ChatConversationSchema from "./schemas/ChatConversationSchema";
import ChatMessageSchema from "./schemas/ChatMessageSchema";
import ChatCannedReplySchema from "./schemas/ChatCannedReplySchema";

export const ChatChannelModel = db.model(ChatChannelSchema);
export const ChatConversationModel = db.model(ChatConversationSchema);
export const ChatMessageModel = db.model(ChatMessageSchema);
export const ChatCannedReplyModel = db.model(ChatCannedReplySchema);

export {
  ChatChannelSchema,
  ChatConversationSchema,
  ChatMessageSchema,
  ChatCannedReplySchema,
};

export type {
  ChatChannelType,
  ChatChannelStatus,
} from "./schemas/ChatChannelSchema";
export type {
  ConversationChannel,
  ConversationStatus,
} from "./schemas/ChatConversationSchema";
export type {
  MessageDirection,
  MessageSenderType,
  MessageType,
} from "./schemas/ChatMessageSchema";

export default db;
