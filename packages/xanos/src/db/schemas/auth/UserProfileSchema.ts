import { Model, XQL } from "xansql";
import UserSchema from "./UserSchema";

class UserProfileSchema extends Model {
  table = "user_profiles";
  schema = {
    id: XQL.id(),
    user: XQL.one(UserSchema).onDelete("CASCADE").unique(),
    firstName: XQL.string(60).nullable(),
    lastName: XQL.string(60).nullable(),
    designation: XQL.string(100).nullable(),
    dateOfBirth: XQL.date().nullable(),
    gender: XQL.gender().nullable(),
    bio: XQL.string(500).nullable(),
    address: XQL.string(500).nullable(),
    city: XQL.string(100).nullable(),
    state: XQL.string(100).nullable(),
    postalCode: XQL.string(20).nullable(),
    country: XQL.string(80).nullable(),
    locale: XQL.string(16).default("en"),
    timezone: XQL.string(64).default("UTC"),
    preferences: XQL.json<Record<string, unknown>>().default(() => ({})),
    createdAt: XQL.createdAt(),
    updatedAt: XQL.updatedAt(),
  };
}

export default UserProfileSchema;
