import { Megaphone, MessageSquareText, PenSquare } from "lucide-react";
import type { AppConfig } from "xanos";
import { SocialCommentModel, SocialPostModel } from "./db";
import { SocialDocs } from "./docs";
import { socialPermission } from "./permission";

const config: AppConfig = {
  type: "app",
  id: "social",
  name: "Social Media",
  description:
    "Publish and schedule posts, manage comments, and track engagement across connected social pages.",
  icon: Megaphone,
  color: "#0ea5e9",
  category: "marketing",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "food_beverage",
    "health_beauty",
    "professional_services",
    "other",
  ],
  order: 55,
  appdocs: SocialDocs,
  onUninstall: {
    message:
      "Uninstalling Social Media will remove saved post drafts and synced comment logs.",
    callback() {},
  },
  permissions: socialPermission,
  contextMenu: [
    {
      label: "New Post",
      icon: PenSquare,
      href: "/posts",
      permission: "publish",
    },
    {
      label: "Comments",
      icon: MessageSquareText,
      href: "/comments",
      permission: "view",
    },
  ],
  ai: {
    models: {
      SocialPostModel,
      SocialCommentModel,
    },
    navigate: [
      { name: "social_overview", url: "/social", description: "Social Media overview" },
      { name: "social_posts", url: "/social/posts", description: "Create, schedule, and manage social posts" },
      { name: "social_calendar", url: "/social/calendar", description: "Scheduled & published post calendar" },
      { name: "social_media", url: "/social/media", description: "Reusable social media library" },
      { name: "social_comments", url: "/social/comments", description: "Manage and reply to page comments" },
      { name: "social_mentions", url: "/social/mentions", description: "Brand mentions & tags" },
      { name: "social_analytics", url: "/social/analytics", description: "Social publishing & comment analytics" },
    ],
    system: [
      {
        title: "Social Media Summary",
        scope: "workspace",
        prompt: `
- Use \`social.summary\` when asked about published/scheduled posts or pending/unreplied page comments.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "social.summary",
        description:
          "Get summary of social media posts (published, scheduled, draft) and comments (pending, replied, hidden).",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const [postRows, commentRows] = await Promise.all([
            SocialPostModel.find({
              where: { organization: ctx.orgId },
              select: { status: true },
            }) as Promise<Array<{ status?: string }>>,
            SocialCommentModel.find({
              where: { organization: ctx.orgId },
              select: { status: true },
            }) as Promise<Array<{ status?: string }>>,
          ]);
          const posts = { published: 0, scheduled: 0, draft: 0 };
          for (const p of postRows ?? []) {
            if (p.status === "published") posts.published += 1;
            else if (p.status === "scheduled") posts.scheduled += 1;
            else if (p.status === "draft") posts.draft += 1;
          }
          const comments = { pending: 0, replied: 0, hidden: 0 };
          for (const c of commentRows ?? []) {
            if (c.status === "pending") comments.pending += 1;
            else if (c.status === "replied") comments.replied += 1;
            else if (c.status === "hidden") comments.hidden += 1;
          }
          const data = { posts, comments };
          return {
            ok: true,
            message: `Posts: ${data.posts.published} published, ${data.posts.scheduled} scheduled. Pending comments: ${data.comments.pending}.`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
