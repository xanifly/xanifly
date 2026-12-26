import db from "xanos/db";
import SocialPostSchema from "./schemas/SocialPostSchema";
import SocialCommentSchema from "./schemas/SocialCommentSchema";

export const SocialPostModel = db.model(SocialPostSchema);
export const SocialCommentModel = db.model(SocialCommentSchema);

export { SocialPostSchema, SocialCommentSchema };
export type { SocialPlatform, SocialPostStatus } from "./schemas/SocialPostSchema";
export type { SocialCommentStatus } from "./schemas/SocialCommentSchema";

export default db;
