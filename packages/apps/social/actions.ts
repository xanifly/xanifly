import { server } from "xanix";
import {
  deleteFacebookPost,
  publishFacebookPost,
  replyToFacebookComment,
  setFacebookCommentHidden,
} from "@xanos/facebook/events";
import { runCustomerAI } from "xanos/customer-ai";
import { OrganizationIntegrationModel, OrganizationModel } from "xanos/db";
import { SocialCommentModel, SocialPostModel } from "./db";

export interface ConnectedSocialPage {
  id: number;
  platform: "facebook";
  pageId: string;
  name: string;
  logo: string | null;
}

export const listConnectedSocialPages = server(
  async (args?: { orgId?: number }): Promise<ConnectedSocialPage[]> => {
    const orgId = Number(args?.orgId ?? 0);
    if (!orgId) return [];
    const rows = await OrganizationIntegrationModel.find({
      where: { organization: orgId, integration: "facebook", status: "active" },
      select: { id: true, identifier: true, label: true, logo: true, config: true },
      order: { id: "asc" },
      limit: { take: 50, skip: 0 },
    });
    return (Array.isArray(rows) ? rows : []).map((r: any) => {
      let logo: string | null = r.logo ? String(r.logo) : null;
      let cfgName: string | null = null;
      try {
        const cfg = typeof r.config === "string" ? JSON.parse(r.config) : r.config;
        if (!logo && cfg?.pictureUrl) logo = String(cfg.pictureUrl);
        if (cfg?.pageName) cfgName = String(cfg.pageName);
      } catch {
        // ignore invalid config JSON
      }
      return {
        id: Number(r.id),
        platform: "facebook" as const,
        pageId: String(r.identifier ?? ""),
        name: String(r.label || cfgName || `Page ${r.identifier}`),
        logo,
      };
    });
  },
);

export const createSocialPost = server(
  async (args?: {
    orgId?: number;
    branchId?: number | null;
    userId?: number | null;
    pageId?: string;
    pageName?: string | null;
    message?: string;
    linkUrl?: string | null;
    mediaUrl?: string | null;
    mode?: "now" | "schedule" | "draft";
    scheduledAt?: string | null;
  }): Promise<{ ok: boolean; error?: string; postId?: number }> => {
    const input = {
      orgId: Number(args?.orgId ?? 0),
      branchId: args?.branchId ?? null,
      userId: args?.userId ?? null,
      pageId: String(args?.pageId ?? "").trim(),
      pageName: args?.pageName ?? null,
      message: String(args?.message ?? ""),
      linkUrl: args?.linkUrl ?? null,
      mediaUrl: args?.mediaUrl ?? null,
      mode: args?.mode ?? "draft",
      scheduledAt: args?.scheduledAt ?? null,
    };
    const message = String(input.message ?? "").trim();
    const linkUrl = String(input.linkUrl ?? "").trim() || null;
    const mediaUrl = String(input.mediaUrl ?? "").trim() || null;
    if (!input.orgId || !input.pageId) {
      return { ok: false, error: "Please select a connected Facebook Page." };
    }
    if (!message && !linkUrl && !mediaUrl) {
      return { ok: false, error: "Post text, link, or image URL is required." };
    }

    let status: "draft" | "scheduled" | "published" | "failed" = "draft";
    let externalPostId: string | null = null;
    let errorMessage: string | null = null;
    let publishedAt: Date | null = null;
    let scheduledDate: Date | null = null;

    if (input.mode === "schedule" && input.scheduledAt) {
      const dt = new Date(input.scheduledAt);
      if (!Number.isFinite(dt.getTime())) {
        return { ok: false, error: "Invalid scheduled date/time." };
      }
      scheduledDate = dt;
      const epochSec = Math.floor(dt.getTime() / 1000);
      const fbRes = await publishFacebookPost({
        orgId: input.orgId,
        pageId: input.pageId,
        message,
        link: linkUrl,
        imageUrl: mediaUrl,
        scheduledPublishTime: epochSec,
      });
      if (fbRes.ok) {
        status = "scheduled";
        externalPostId = fbRes.postId || null;
      } else {
        status = "failed";
        errorMessage = fbRes.error;
      }
    } else if (input.mode === "now") {
      const fbRes = await publishFacebookPost({
        orgId: input.orgId,
        pageId: input.pageId,
        message,
        link: linkUrl,
        imageUrl: mediaUrl,
      });
      if (fbRes.ok) {
        status = "published";
        externalPostId = fbRes.postId || null;
        publishedAt = new Date();
      } else {
        status = "failed";
        errorMessage = fbRes.error;
      }
    }

    const created: any = await SocialPostModel.create({
      data: {
        organization: input.orgId,
        branch: input.branchId || null,
        platform: "facebook",
        sourceId: input.pageId,
        sourceLabel: input.pageName || `Page ${input.pageId}`,
        externalPostId,
        message,
        linkUrl,
        mediaUrl,
        status,
        scheduledAt: scheduledDate,
        publishedAt,
        errorMessage,
        createdBy: input.userId || null,
      },
    });
    const row = Array.isArray(created) ? created[0] : created;
    if (status === "failed") {
      return {
        ok: false,
        error: errorMessage || "Failed to publish post.",
        postId: Number(row?.id),
      };
    }
    return { ok: true, postId: Number(row?.id) };
  },
);

export const replySocialComment = server(
  async (args?: {
    orgId?: number;
    userId?: number | null;
    commentId?: number;
    message?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    const input = {
      orgId: Number(args?.orgId ?? 0),
      userId: args?.userId ?? null,
      commentId: Number(args?.commentId ?? 0),
      message: String(args?.message ?? ""),
    };
    const message = String(input.message ?? "").trim();
    if (!input.orgId || !input.commentId || !message) {
      return { ok: false, error: "Reply message is required." };
    }
    const comment: any = await SocialCommentModel.findOne({
      where: { id: input.commentId, organization: input.orgId },
    });
    if (!comment) return { ok: false, error: "Comment not found." };

    const fbRes = await replyToFacebookComment({
      orgId: input.orgId,
      pageId: String(comment.sourceId ?? ""),
      commentId: String(comment.externalCommentId ?? ""),
      message,
    });
    if (!fbRes.ok) return { ok: false, error: fbRes.error };

    await SocialCommentModel.update({
      where: { id: input.commentId },
      data: {
        replyText: message,
        repliedBy: input.userId || null,
        aiReplied: false,
        status: "replied",
      },
    });
    return { ok: true };
  },
);

export const toggleSocialCommentHidden = server(
  async (args?: {
    orgId?: number;
    commentId?: number;
    hide?: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    const input = {
      orgId: Number(args?.orgId ?? 0),
      commentId: Number(args?.commentId ?? 0),
      hide: Boolean(args?.hide),
    };
    const comment: any = await SocialCommentModel.findOne({
      where: { id: input.commentId, organization: input.orgId },
    });
    if (!comment) return { ok: false, error: "Comment not found." };

    const fbRes = await setFacebookCommentHidden({
      orgId: input.orgId,
      pageId: String(comment.sourceId ?? ""),
      commentId: String(comment.externalCommentId ?? ""),
      isHidden: input.hide,
    });
    if (!fbRes.ok) return { ok: false, error: fbRes.error };

    await SocialCommentModel.update({
      where: { id: input.commentId },
      data: {
        isHidden: input.hide,
        status: input.hide ? "hidden" : comment.replyText ? "replied" : "pending",
      },
    });
    return { ok: true };
  },
);

export const deleteSocialPost = server(
  async (args?: {
    orgId?: number;
    postId?: number;
    deleteFromPlatform?: boolean;
  }): Promise<{ ok: boolean; error?: string; warning?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const postId = Number(args?.postId ?? 0);
    const deleteFromPlatform = args?.deleteFromPlatform !== false;
    if (!orgId || !postId) {
      return { ok: false, error: "Invalid post ID." };
    }
    const post: any = await SocialPostModel.findOne({
      where: { id: postId, organization: orgId },
    });
    if (!post) return { ok: false, error: "Post not found." };

    let warning: string | undefined;
    const extId = String(post.externalPostId ?? "").trim();
    if (
      deleteFromPlatform &&
      extId &&
      (post.status === "published" || post.status === "scheduled")
    ) {
      const fbRes = await deleteFacebookPost({
        orgId,
        pageId: String(post.sourceId ?? ""),
        postId: extId,
      });
      if (!fbRes.ok) {
        warning = fbRes.error;
      }
    }

    await SocialPostModel.delete({
      where: { id: postId, organization: orgId },
    });
    return { ok: true, ...(warning ? { warning } : {}) };
  },
);

export const draftAiCommentReply = server(
  async (args?: {
    orgId?: number;
    commentId?: number;
  }): Promise<{ ok: boolean; reply?: string; error?: string }> => {
    const orgId = Number(args?.orgId ?? 0);
    const commentId = Number(args?.commentId ?? 0);
    if (!orgId || !commentId) {
      return { ok: false, error: "Invalid comment." };
    }
    const [comment, org] = await Promise.all([
      SocialCommentModel.findOne({
        where: { id: commentId, organization: orgId },
      }),
      OrganizationModel.findOne({
        where: { id: orgId },
        select: { name: true, currency: true },
      }),
    ]);
    if (!comment) return { ok: false, error: "Comment not found." };

    const aiRes = await runCustomerAI({
      room: `social_comment:${commentId}`,
      orgId,
      orgName: String((org as any)?.name ?? "Shop"),
      currency: String((org as any)?.currency ?? "BDT"),
      message: `Public Facebook comment from ${comment.authorName}: "${comment.message}"\nWrite a short, polite public reply (1-2 sentences, no buttons/cards).`,
      customerName: String(comment.authorName ?? ""),
      channel: "comment",
    });
    const reply = String(aiRes.reply ?? "").trim();
    if (!aiRes.ok || !reply) {
      return { ok: false, error: aiRes.error || "Could not generate AI reply." };
    }
    return { ok: true, reply };
  },
);
