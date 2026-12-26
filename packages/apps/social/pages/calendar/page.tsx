"use client";

import { useMemo, useState } from "react";
import { useSync } from "xansync";
import { ChevronLeft, ChevronRight, PenSquare } from "lucide-react";
import { navigate } from "xanix";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Badge, Button, Card, CardContent } from "xanos/ui";
import { SocialPostModel } from "../../db";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function SocialCalendarPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const now = new Date();
  const [cursor, setCursor] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1),
  );

  const postsState = useSync(async () => {
    if (!orgId) return [];
    const rows = await SocialPostModel.find({
      where: { organization: orgId },
      order: { id: "desc" },
      limit: { take: 200, skip: 0 },
    });
    return Array.isArray(rows) ? rows : [];
  }, [orgId]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const arr: Array<{ day: number | null; key: string; posts: any[] }> = [];
    for (let i = 0; i < firstDay; i++) {
      arr.push({ day: null, key: `empty-${i}`, posts: [] });
    }
    const allPosts = postsState.data ?? [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dayPosts = allPosts.filter((p: any) => {
        const ref = p.scheduledAt || p.publishedAt || p.createdAt;
        if (!ref) return false;
        const dt = new Date(ref);
        return (
          dt.getFullYear() === year &&
          dt.getMonth() === month &&
          dt.getDate() === d
        );
      });
      arr.push({ day: d, key: `day-${d}`, posts: dayPosts });
    }
    return arr;
  }, [year, month, postsState.data]);

  if (!workspace) return null;
  const baseHref = orgBranchHref(workspace.org.oid, workspace.branch.bid);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-40 text-center text-sm font-semibold">
            {monthLabel}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <Button size="sm" onClick={() => navigate(`${baseHref}/social/posts`)}>
          <PenSquare className="mr-1.5 size-4" />
          New Post
        </Button>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="grid grid-cols-7 border-b bg-muted/40">
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                className="px-2 py-2 text-center text-[11px] font-semibold text-muted-foreground"
              >
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((c) => {
              const isToday =
                c.day !== null &&
                year === now.getFullYear() &&
                month === now.getMonth() &&
                c.day === now.getDate();
              return (
                <div
                  key={c.key}
                  className={`min-h-24 border-b border-r p-1.5 last:border-r-0 ${
                    c.day === null ? "bg-muted/20" : "bg-background"
                  }`}
                >
                  {c.day !== null && (
                    <>
                      <div
                        className={`mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs font-medium ${
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {c.day}
                      </div>
                      <div className="flex flex-col gap-1">
                        {c.posts.slice(0, 3).map((p: any) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              navigate(`${baseHref}/social/posts`)
                            }
                            className="flex w-full items-center gap-1 truncate rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-left text-[10.5px] hover:bg-muted"
                          >
                            <Badge
                              variant={
                                p.status === "published"
                                  ? "default"
                                  : p.status === "failed"
                                    ? "destructive"
                                    : "secondary"
                              }
                              className="h-3.5 px-1 text-[8.5px] uppercase"
                            >
                              {p.status[0]}
                            </Badge>
                            <span className="truncate">{p.message}</span>
                          </button>
                        ))}
                        {c.posts.length > 3 && (
                          <span className="px-1 text-[10px] text-muted-foreground">
                            +{c.posts.length - 3} more
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
