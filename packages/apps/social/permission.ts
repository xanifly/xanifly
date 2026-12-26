import { Permission } from "xanos/permissions";

export const socialPermission = new Permission({
  app: "social",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Social Media",
      description: "View social posts, comments, and engagement overview.",
    },
    {
      key: "publish",
      label: "Publish Posts",
      description: "Create, schedule, and publish posts to connected pages.",
    },
    {
      key: "reply",
      label: "Reply & Moderate Comments",
      description: "Reply to, hide, or unhide comments on connected pages.",
    },
    {
      key: "delete",
      label: "Delete Social Records",
      description: "Delete draft posts or archived comment logs.",
    },
  ] as const,
});
