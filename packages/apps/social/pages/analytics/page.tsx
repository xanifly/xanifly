"use client";

import { useSync } from "xansync";
import { CheckCircle2, Clock, EyeOff, MessageSquareText, Send, Sparkles } from "lucide-react";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Card, CardContent, CardHeader, CardTitle, Skeleton } from "xanos/ui";
import { SocialCommentModel, SocialPostModel } from "../../db";

export default function SocialAnalyticsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const state = useSync(async () => {
    if (!orgId) return null;
    const [postRows, commentRows] = await Promise.all([
      SocialPostModel.find({
        where: { organization: orgId },
        select: { status: true },
        cache: true,
      }) as Promise<Array<{ status?: string }>>,
      SocialCommentModel.find({
        where: { organization: orgId },
        select: { status: true, aiReplied: true },
        cache: true,
      }) as Promise<Array<{ status?: string; aiReplied?: boolean }>>,
    ]);
    let published = 0;
    let scheduled = 0;
    let draft = 0;
    let failed = 0;
    for (const p of postRows ?? []) {
      if (p.status === "published") published += 1;
      else if (p.status === "scheduled") scheduled += 1;
      else if (p.status === "draft") draft += 1;
      else if (p.status === "failed") failed += 1;
    }
    let pendingComments = 0;
    let repliedComments = 0;
    let aiRepliedComments = 0;
    let hiddenComments = 0;
    for (const c of commentRows ?? []) {
      if (c.status === "pending") pendingComments += 1;
      else if (c.status === "replied") repliedComments += 1;
      else if (c.status === "hidden") hiddenComments += 1;
      if (c.aiReplied) aiRepliedComments += 1;
    }
    const total = (commentRows ?? []).length;
    const responseRate =
      total > 0 ? Math.round((repliedComments / total) * 100) : 0;
    return {
      published,
      scheduled,
      draft,
      failed,
      totalComments: total,
      pendingComments,
      repliedComments,
      aiRepliedComments,
      hiddenComments,
      responseRate,
    };
  }, [orgId]);

  if (!workspace) return null;
  const s = state.data;

  if (state.isLoading && !s) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Published Posts
            </CardTitle>
            <Send className="size-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.published ?? 0}</div>
            <p className="text-xs text-muted-foreground">
              {s?.failed ?? 0} failed · {s?.draft ?? 0} drafts
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Scheduled Queue
            </CardTitle>
            <Clock className="size-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.scheduled ?? 0}</div>
            <p className="text-xs text-muted-foreground">Queued for auto-publish</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Comment Response Rate
            </CardTitle>
            <CheckCircle2 className="size-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.responseRate ?? 0}%</div>
            <p className="text-xs text-muted-foreground">
              {s?.repliedComments ?? 0} of {s?.totalComments ?? 0} replied
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Pending Comments
            </CardTitle>
            <MessageSquareText className="size-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.pendingComments ?? 0}</div>
            <p className="text-xs text-muted-foreground">Awaiting reply</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              AI Auto-Replies
            </CardTitle>
            <Sparkles className="size-4 text-violet-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.aiRepliedComments ?? 0}</div>
            <p className="text-xs text-muted-foreground">Handled automatically</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Hidden / Moderated
            </CardTitle>
            <EyeOff className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.hiddenComments ?? 0}</div>
            <p className="text-xs text-muted-foreground">Spam or moderated comments</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
