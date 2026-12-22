import type { ReactNode } from "react";
import { ArrowLeft, Inbox, PlugZap, Zap } from "lucide-react";
import { navigate, pathname } from "xanix";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Button, ScrollArea } from "xanos/ui";

const SUB_PAGE_META: Array<{
  suffix: string;
  title: string;
  description: string;
  icon: typeof Inbox;
}> = [
  {
    suffix: "/canned-replies",
    title: "Quick Replies",
    description: "Reusable /slash reply templates for agents",
    icon: Zap,
  },
  {
    suffix: "/channels",
    title: "Channels & AI",
    description: "Connect social accounts, web widget & AI settings",
    icon: PlugZap,
  },
  {
    suffix: "/calls",
    title: "Call Logs",
    description: "Inbound, outbound & missed call history",
    icon: Inbox,
  },
];

export default function ChatLayout({ children }: { children: ReactNode }) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/chat`;
  const isInbox = currentPath.is(baseHref, { exact: true });

  // Full-bleed Messenger-style Inbox (zero app sidebar)
  if (isInbox) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
        {children}
      </div>
    );
  }

  // Clean header bar for sub-pages (Quick Replies, Channels & AI, Call Logs)
  const meta = SUB_PAGE_META.find((m) =>
    currentPath.is(`${baseHref}${m.suffix}`, { exact: false }),
  );
  const PageIcon = meta?.icon ?? Inbox;

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card/40 px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() => navigate(baseHref)}
          >
            <ArrowLeft className="size-4" />
            <span>Inbox</span>
          </Button>
          <span className="h-5 w-px bg-border" />
          <div className="flex min-w-0 items-center gap-2">
            <PageIcon className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold">
                {meta?.title ?? "Chat"}
              </h1>
              {meta?.description && (
                <p className="hidden truncate text-xs text-muted-foreground sm:block">
                  {meta.description}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
          {children}
        </div>
      </ScrollArea>
    </div>
  );
}
