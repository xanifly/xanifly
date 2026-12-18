import { Model, XQL } from "xansql";
import UserSchema from "./UserSchema";

class SocialAccountSchema extends Model {
  table = "social_accounts";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").index(),
    provider: XQL.enum(["google", "github", "apple", "facebook"] as const).index(),
    providerAccountId: XQL.string(191).min(1).index(),
    email: XQL.email().nullable(),
    name: XQL.string(120).nullable(),
    avatar: XQL.string(512).nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default SocialAccountSchema;
