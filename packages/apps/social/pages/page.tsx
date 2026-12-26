"use client";

import { useSync } from "xansync";
import { navigate } from "xanix";
import {
  Clock,
  EyeOff,
  Megaphone,
  MessageSquareText,
  PenSquare,
  Send,
} from "lucide-react";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Skeleton } from "xanos/ui";
import {
  listConnectedSocialPages,
  type ConnectedSocialPage,
} from "../actions";
import { SocialCommentModel, SocialPostModel } from "../db";

export default function SocialOverviewPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const statsState = useSync(async () => {
    if (!orgId) return null;
    const [
      pages,
      published,
      scheduled,
      drafts,
      pendingComments,
      repliedComments,
      hiddenComments,
    ] = await Promise.all([
      listConnectedSocialPages({ orgId }),
      SocialPostModel.count({ organization: orgId, status: "published" }),
      SocialPostModel.count({ organization: orgId, status: "scheduled" }),
      SocialPostModel.count({ organization: orgId, status: "draft" }),
      SocialCommentModel.count({ organization: orgId, status: "pending" }),
      SocialCommentModel.count({ organization: orgId, status: "replied" }),
      SocialCommentModel.count({ organization: orgId, status: "hidden" }),
    ]);
    return {
      pages,
      published: Number(published ?? 0),
      scheduled: Number(scheduled ?? 0),
      drafts: Number(drafts ?? 0),
      pendingComments: Number(pendingComments ?? 0),
      repliedComments: Number(repliedComments ?? 0),
      hiddenComments: Number(hiddenComments ?? 0),
    };
  }, [orgId]);

  if (!workspace) return null;
  const baseHref = orgBranchHref(workspace.org.oid, workspace.branch.bid);
  const s = statsState.data;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
            <Megaphone className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Social Media</h1>
            <p className="text-sm text-muted-foreground">
              Publish posts, schedule content, and manage comments across connected pages.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate(`${baseHref}/social/comments`)}
          >
            <MessageSquareText className="mr-2 size-4" />
            Comments
          </Button>
          <Button onClick={() => navigate(`${baseHref}/social/posts`)}>
            <PenSquare className="mr-2 size-4" />
            New Post
          </Button>
        </div>
      </div>

      {statsState.isLoading && !s ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Published Posts
              </CardTitle>
              <Send className="size-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{s?.published ?? 0}</div>
              <p className="text-xs text-muted-foreground">{s?.drafts ?? 0} draft(s)</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Scheduled
              </CardTitle>
              <Clock className="size-4 text-sky-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{s?.scheduled ?? 0}</div>
              <p className="text-xs text-muted-foreground">Queued for publish</p>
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
              <p className="text-xs text-muted-foreground">
                {s?.repliedComments ?? 0} replied
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Hidden Comments
              </CardTitle>
              <EyeOff className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{s?.hiddenComments ?? 0}</div>
              <p className="text-xs text-muted-foreground">Moderated / spam</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-semibold">Connected Pages</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`${baseHref}/settings/integrations`)}
          >
            Manage Integrations
          </Button>
        </CardHeader>
        <CardContent>
          {!s || s.pages.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-sm text-muted-foreground">
              <p>No Facebook Pages connected yet.</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`${baseHref}/settings/integrations`)}
              >
                Connect Facebook Page
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {s.pages.map((p: ConnectedSocialPage) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2.5"
                >
                  {p.logo ? (
                    <img
                      src={p.logo}
                      alt={p.name}
                      className="size-8 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex size-8 items-center justify-center rounded-full bg-sky-500/15 text-xs font-semibold text-sky-600">
                      FB
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{p.name}</div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Badge variant="secondary" className="text-[10px]">
                        Facebook
                      </Badge>
                      <span>ID: {p.pageId}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
