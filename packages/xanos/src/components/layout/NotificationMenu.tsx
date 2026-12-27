import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Bell, CheckCheck } from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { cn } from "cn";
import { Drawer } from "@/components/layout/DrawerHost";
import { useUserBranchWorkspace } from "@/hooks";
import { extractRelationId, orgBranchHref } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { BranchModel, NotificationModel, OrganizationModel } from "xanos/db";

function formatRelativeTime(value: string | Date): string {
  const date = new Date(value);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function NotificationMenu({ userId }: { userId: number }) {
  const workspace = useUserBranchWorkspace();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [markingAll, setMarkingAll] = useState(false);
  const lastSeenIdRef = useRef<number | null>(null);

  const { data: unreadCountRaw, reload: reloadCount } = useSync(
    () =>
      NotificationModel.count(
        { user: userId, readAt: null },
        { cache: false },
      ),
    [userId],
  );
  const unreadCount = unreadCountRaw ?? 0;

  const {
    data: items,
    isLoading,
    reload: reloadItems,
  } = useSync(async () => {
    if (!open) return [];
    return await NotificationModel.find({
      where: { user: userId },
      order: { id: "desc" },
      limit: { take: 40, skip: 0 },
      cache: false,
    });
  }, [userId, open]);

  // Live poll for brand-new notifications -> fire Toast + optional Browser Push
  useEffect(() => {
    if (!userId) return;
    let active = true;

    const checkLatest = async () => {
      try {
        const rows = (await NotificationModel.find({
          where: { user: userId },
          order: { id: "desc" },
          limit: { take: 1, skip: 0 },
          cache: false,
        })) as any[];
        if (!active) return;
        const latest = rows?.[0];
        const latestId = Number(latest?.id ?? 0);
        if (lastSeenIdRef.current === null) {
          lastSeenIdRef.current = latestId;
          return;
        }
        if (latestId > lastSeenIdRef.current) {
          lastSeenIdRef.current = latestId;
          void reloadCount();
          if (open) void reloadItems();
          if (!latest.readAt) {
            const actionLabel = getItemActionLabel(latest);
            toast.add({
              title: String(latest.title ?? "New notification"),
              description: String(latest.message ?? ""),
              type: "info",
              ...(actionLabel
                ? {
                    actionProps: {
                      children: actionLabel,
                      onClick: () => {
                        void handleOpenItem(latest);
                      },
                    },
                  }
                : {}),
            });
            if (
              typeof window !== "undefined" &&
              "Notification" in window &&
              window.Notification.permission === "granted" &&
              document.hidden
            ) {
              const push = new window.Notification(
                String(latest.title ?? "New notification"),
                { body: String(latest.message ?? "") },
              );
              push.onclick = () => {
                window.focus();
                if (latest.actionUrl) navigate(String(latest.actionUrl));
              };
            }
          }
        }
      } catch {
        // non-blocking poll
      }
    };

    void checkLatest();
    const timer = window.setInterval(() => {
      void checkLatest();
    }, 10_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [userId, open]);

  const visibleItems = useMemo(() => {
    const all = items ?? [];
    if (filter === "unread") {
      return all.filter((item) => !item.readAt);
    }
    return all;
  }, [items, filter]);

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await NotificationModel.update({
        where: { user: userId, readAt: null },
        data: { readAt: new Date() },
      });
      await Promise.all([reloadCount(), reloadItems()]);
    } finally {
      setMarkingAll(false);
    }
  };

  const parseMeta = (raw: unknown): Record<string, any> => {
    if (raw && typeof raw === "object") return raw as Record<string, any>;
    if (typeof raw === "string" && raw.trim()) {
      try {
        return JSON.parse(raw) as Record<string, any>;
      } catch {
        return {};
      }
    }
    return {};
  };

  const getItemActionLabel = (item: any): string | null => {
    const meta = parseMeta(item?.metadata);
    if (Number(meta.orderId ?? 0) > 0) return "View Order";
    if (Number(meta.conversationId ?? 0) > 0) return "Open Chat";
    if (item?.actionUrl) return "Open";
    return null;
  };

  const handleOpenItem = async (item: any) => {
    if (!item.readAt) {
      await NotificationModel.update({
        where: { id: item.id },
        data: { readAt: new Date() },
      }).catch(() => {});
      void Promise.all([reloadCount(), reloadItems()]);
    }
    const meta = parseMeta(item?.metadata);
    const orderId = Number(meta.orderId ?? 0);
    const conversationId = Number(meta.conversationId ?? 0);
    const itemOrgId = extractRelationId(item?.organization);
    const itemBranchId = extractRelationId(item?.branch);
    const isSameOrg =
      !itemOrgId || (workspace && itemOrgId === workspace.org.id);

    setOpen(false);

    // Cross-org notification: resolve target org/branch URL so we switch cleanly
    // instead of opening another org's order/chat inside the wrong workspace.
    if (!isSameOrg && itemOrgId > 0) {
      if (item.actionUrl) {
        navigate(String(item.actionUrl));
        return;
      }
      try {
        const [targetOrg, targetBranch] = await Promise.all([
          OrganizationModel.findById(itemOrgId),
          itemBranchId > 0
            ? BranchModel.findById(itemBranchId)
            : BranchModel.findOne({ where: { organization: itemOrgId } }),
        ]);
        if (targetOrg?.oid && targetBranch?.bid) {
          const base = orgBranchHref(targetOrg.oid, targetBranch.bid);
          if (conversationId > 0) {
            navigate(`${base}/chat?conv=${conversationId}`);
            return;
          }
          if (orderId > 0) {
            navigate(`${base}/orders/list`);
            return;
          }
          navigate(base);
          return;
        }
      } catch {
        // fall through to safe fallback
      }
      toast.add({
        title: "Could not switch to that organization.",
        type: "error",
      });
      return;
    }

    if (orderId > 0) {
      Drawer.open("orders:view", { orderId });
      return;
    }
    if (conversationId > 0 && workspace) {
      navigate(
        `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/chat?conv=${conversationId}`,
      );
      return;
    }
    if (item.actionUrl) {
      navigate(item.actionUrl);
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative size-10 md:size-8"
            aria-label="Notifications"
          />
        }
      >
        <Bell className="size-5 md:size-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex size-2 md:size-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-rose-500 ring-2 ring-background" />
          </span>
        )}
      </SheetTrigger>

      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-md">
        <SheetHeader className="gap-3 border-b px-5 py-4 pr-14">
          <div className="flex items-center gap-2">
            <SheetTitle>Notifications</SheetTitle>
            {unreadCount > 0 && (
              <Badge variant="secondary">{unreadCount} unread</Badge>
            )}
          </div>
          <SheetDescription className="text-[13px]">
            Workspace alerts, invitations, and account updates.
          </SheetDescription>

          <div className="flex items-center justify-between gap-2 pt-1">
            <Tabs
              value={filter}
              onValueChange={(v) => setFilter(v === "unread" ? "unread" : "all")}
            >
              <TabsList className="h-8">
                <TabsTrigger value="all" className="text-xs">
                  All
                </TabsTrigger>
                <TabsTrigger value="unread" className="text-xs">
                  Unread
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={markingAll}
                onClick={handleMarkAll}
              >
                <CheckCheck data-icon="inline-start" />
                Mark all read
              </Button>
            )}
          </div>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          {isLoading ? (
            <div className="flex flex-col gap-3 p-5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-2 rounded-lg border p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-3/4" />
                </div>
              ))}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="p-5">
              <Empty className="border py-12">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Bell />
                  </EmptyMedia>
                  <EmptyTitle>
                    {filter === "unread"
                      ? "All caught up"
                      : "No notifications yet"}
                  </EmptyTitle>
                  <EmptyDescription>
                    {filter === "unread"
                      ? "You have no unread notifications right now."
                      : "Invitations, low-balance alerts, and workspace updates will appear here."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          ) : (
            <div className="divide-y">
              {visibleItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className={cn(
                    "flex w-full flex-col gap-1.5 px-5 py-4 text-left transition-colors hover:bg-muted/50",
                    !item.readAt && "bg-muted/30",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {!item.readAt && (
                        <span className="size-2 shrink-0 rounded-full bg-rose-500" />
                      )}
                      <span className="truncate text-sm font-medium text-foreground">
                        {item.title}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="line-clamp-3 text-xs/relaxed text-muted-foreground">
                    {item.message}
                  </p>
                  {(() => {
                    const actionLabel = getItemActionLabel(item);
                    if (!item.type && !actionLabel) return null;
                    return (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        {item.type ? (
                          <Badge variant="outline" className="capitalize">
                            {String(item.type).replace(/[._-]+/g, " ")}
                          </Badge>
                        ) : (
                          <span />
                        )}
                        {actionLabel && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-foreground/80">
                            {actionLabel}
                            <ArrowUpRight className="size-3" />
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </button>
              ))}
            </div>
          )}
        </ScrollArea>

        <Separator />
        <SheetFooter className="flex-row items-center justify-between px-5 py-3">
          <span className="text-xs text-muted-foreground">
            {visibleItems.length}{" "}
            {visibleItems.length === 1 ? "notification" : "notifications"}
          </span>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={markingAll}
              onClick={handleMarkAll}
            >
              Mark all as read
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
