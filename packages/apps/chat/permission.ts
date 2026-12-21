import { Permission } from "xanos/permissions";

export const chatPermission = new Permission({
  app: "chat",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View Inbox",
      description: "View unified conversations, messages, and call logs.",
    },
    {
      key: "reply",
      label: "Reply & Handle Calls",
      description: "Send messages, toggle AI handoff, and manage calls.",
    },
    {
      key: "manage",
      label: "Manage Channels & AI",
      description: "Configure web chat widget, channels, and canned replies.",
    },
    {
      key: "delete",
      label: "Delete Conversations",
      description: "Permanently remove conversations and quick replies.",
    },
  ] as const,
});
