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
    const [
      published,
      scheduled,
      draft,
      failed,
      totalComments,
      pendingComments,
      repliedComments,
      aiRepliedComments,
      hiddenComments,
    ] = await Promise.all([
      SocialPostModel.count({ organization: orgId, status: "published" }),
      SocialPostModel.count({ organization: orgId, status: "scheduled" }),
      SocialPostModel.count({ organization: orgId, status: "draft" }),
      SocialPostModel.count({ organization: orgId, status: "failed" }),
      SocialCommentModel.count({ organization: orgId }),
      SocialCommentModel.count({ organization: orgId, status: "pending" }),
      SocialCommentModel.count({ organization: orgId, status: "replied" }),
      SocialCommentModel.count({ organization: orgId, aiReplied: true }),
      SocialCommentModel.count({ organization: orgId, status: "hidden" }),
    ]);
    const total = Number(totalComments ?? 0);
    const replied = Number(repliedComments ?? 0);
    const responseRate = total > 0 ? Math.round((replied / total) * 100) : 0;
    return {
      published: Number(published ?? 0),
      scheduled: Number(scheduled ?? 0),
      draft: Number(draft ?? 0),
      failed: Number(failed ?? 0),
      totalComments: total,
      pendingComments: Number(pendingComments ?? 0),
      repliedComments: replied,
      aiRepliedComments: Number(aiRepliedComments ?? 0),
      hiddenComments: Number(hiddenComments ?? 0),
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
