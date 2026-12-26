import { Facebook, type FacebookChangeEvent } from "@xanos/facebook/events";
import { SocketServer } from "xanos/server";
import { SocialCommentModel } from "./db";

let registered = false;

async function handleFacebookChange(ev: FacebookChangeEvent) {
  if (ev.field !== "feed") return;
  const val = (ev.value ?? {}) as Record<string, any>;
  if (val.item !== "comment" || val.verb !== "add") return;

  const commentId = String(val.comment_id ?? "").trim();
  const postId = String(val.post_id ?? "").trim();
  const authorId = String(val.from?.id ?? "").trim();
  const authorName = String(val.from?.name ?? "Facebook User").trim() || "Facebook User";
  const message = String(val.message ?? "").trim();

  // Skip empty comments or comments authored by the page itself
  if (!commentId || !postId || !message || (authorId && authorId === ev.pageId)) {
    return;
  }

  const existing = await SocialCommentModel.findOne({
    where: {
      organization: ev.orgId,
      externalCommentId: commentId,
    },
  });
  if (existing) return;

  const created: any = await SocialCommentModel.create({
    data: {
      organization: ev.orgId,
      branch: ev.branchId || null,
      platform: "facebook",
      sourceId: ev.pageId,
      externalPostId: postId,
      externalCommentId: commentId,
      parentCommentId: val.parent_id ? String(val.parent_id) : null,
      authorId: authorId || null,
      authorName,
      message,
      status: "pending",
      isHidden: false,
      aiReplied: false,
    },
  });
  const row = Array.isArray(created) ? created[0] : created;

  SocketServer.emitToOrg(ev.orgId, "social:comments", "social:comment_new", {
    commentId: Number(row?.id ?? 0),
  });
}

export function registerSocialServer() {
  if (registered) return;
  registered = true;
  Facebook.on("change", (ev) => {
    void handleFacebookChange(ev).catch((err) => {
      console.warn(
        "[social] failed to handle facebook comment event:",
        err instanceof Error ? err.message : err,
      );
    });
  });
}

registerSocialServer();
