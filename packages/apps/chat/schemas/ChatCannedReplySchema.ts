import { Model, XQL } from "xansql";
import { OrganizationSchema } from "xanos/db";

class ChatCannedReplySchema extends Model {
  table = "chat_canned_replies";
  schema = {
    id: XQL.id(),
    organization: XQL.one(OrganizationSchema).onDelete("CASCADE").index(),
    shortcut: XQL.string(60).index(), // e.g. /price, /delivery
    title: XQL.string(120),
    category: XQL.string(60).default("General"),
    body: XQL.string(2000),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default ChatCannedReplySchema;
