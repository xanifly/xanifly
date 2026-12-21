import type { ReactNode } from "react";
import {
  Inbox,
  Phone,
  PlugZap,
  Zap,
} from "lucide-react";
import { pathname } from "xanix";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

export default function ChatLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/chat`;
  const isInbox = currentPath.is(baseHref, { exact: true });

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Chat",
      items: [
        {
          label: "Inbox",
          title: "Unified Inbox",
          description: "All social, web chat, SMS & call conversations",
          href: baseHref,
          icon: Inbox,
          exact: true,
        },
        {
          label: "Call Logs",
          title: "Call Logs",
          description: "Inbound, outbound & missed calls (SIP ready)",
          href: `${baseHref}/calls`,
          icon: Phone,
          exact: false,
        },
        {
          label: "Quick Replies",
          title: "Quick Replies",
          description: "Reusable /slash reply templates for agents",
          href: `${baseHref}/canned-replies`,
          icon: Zap,
          exact: false,
        },
        {
          label: "Channels & AI",
          title: "Channels & AI Setup",
          description: "Web chat widget embed, social & SIP trunk status",
          href: `${baseHref}/channels`,
          icon: PlugZap,
          exact: false,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Chat"
      drawerDescription="Omnichannel inbox, calls & widget"
      defaultTitle="Unified Inbox"
      disableScroll={isInbox}
      scrollContainerClassName={isInbox ? "p-0" : "p-4 md:p-6"}
      contentClassName={
        isInbox
          ? "flex h-full min-h-0 w-full flex-col"
          : "flex w-full flex-col gap-6"
      }
    >
      {children}
    </SectionSidebarLayout>
  );
}
