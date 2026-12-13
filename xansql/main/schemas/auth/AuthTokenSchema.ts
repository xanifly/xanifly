import { Model, XQL } from "xansql";
import UserSchema from "./UserSchema";

class AuthTokenSchema extends Model {
  table = "auth_tokens";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").nullable().index(),
    identifier: XQL.string(255).min(1).index(),
    channel: XQL.enum(["email", "phone"] as const).index(),
    type: XQL.enum([
      "login_otp",
      "register_otp",
      "email_verification",
      "phone_verification",
      "password_reset",
    ] as const).index(),
    tokenHash: XQL.string(128).min(1).index(),
    attempts: XQL.number().int().min(0).default(0),
    expiresAt: XQL.date(),
    usedAt: XQL.date().nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default AuthTokenSchema;
