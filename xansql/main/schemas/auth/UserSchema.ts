import { Model, XQL } from "xansql";
import { toPublicUploadUrl } from "../../utils";

class UserSchema extends Model {
  table = "users";
  schema = {
    id: XQL.id(),
    name: XQL.string(120).min(1).nullable(),
    email: XQL.email().unique(),
    password: XQL.password()
      .nullable()
      .transform(() => undefined),
    phone: XQL.string(30).unique().nullable(),
    avatar: XQL.photo().nullable().transform(toPublicUploadUrl),
    type: XQL.enum(["admin", "user"] as const)
      .default("user")
      .index(),
    permissions: XQL.array(XQL.string()).default(() => []),
    status: XQL.status(["active", "suspended", "pending"] as const)
      .default("active")
      .index(),
    emailVerifiedAt: XQL.date().nullable(),
    phoneVerifiedAt: XQL.date().nullable(),
    lastLoginAt: XQL.date().nullable(),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default UserSchema;
