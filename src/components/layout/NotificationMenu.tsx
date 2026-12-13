import { useState } from "react";
import { Bell } from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { NotificationModel } from "../../../xansql/main";

export function NotificationMenu({ userId }: { userId: number }) {
  const [open, setOpen] = useState(false);

  const { data: unreadCountRaw, reload: reloadCount } = useSync(
    () => NotificationModel.count({ user: userId, readAt: null }, { cache: true }),
    [userId],
  );
  const unreadCount = unreadCountRaw ?? 0;

  const { data: items, isLoading, reload: reloadItems } = useSync(async () => {
    if (!open) return [];
    return await NotificationModel.find({
      where: { user: userId },
      order: { id: "desc" },
      limit: { take: 15, skip: 0 },
      cache: true,
    });
  }, [userId, open]);

  const handleMarkAll = async () => {
    await NotificationModel.update({
      where: { user: userId, readAt: null },
      data: { readAt: new Date() },
    });
    await Promise.all([reloadCount(), reloadItems()]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative size-8"
            aria-label="Notifications"
          />
        }
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary" />
        )}
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-80 p-0 shadow-none">
        <div className="flex items-center justify-between border-b px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold">Notifications</span>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                {unreadCount} new
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleMarkAll}
            >
              Mark all read
            </Button>
          )}
        </div>

        <ScrollArea className="max-h-72">
          {isLoading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              Loading...
            </div>
          ) : !items?.length ? (
            <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-center text-xs text-muted-foreground">
              <Bell className="size-4 opacity-40" />
              <span>No notifications</span>
            </div>
          ) : (
            <div className="divide-y">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (item.actionUrl) navigate(item.actionUrl);
                  }}
                  className={cn(
                    "flex w-full flex-col gap-1 px-3.5 py-2.5 text-left hover:bg-muted/60",
                    !item.readAt && "bg-muted/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium">{item.title}</span>
                    {!item.readAt && (
                      <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                    )}
                  </div>
                  <p className="line-clamp-2 text-[11px] text-muted-foreground">
                    {item.message}
                  </p>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
