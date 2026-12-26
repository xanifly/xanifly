"use client";

import { useEffect, useState } from "react";
import { useSync } from "xansync";
import { Clock, Image as ImageIcon, Link2, Send, Trash2 } from "lucide-react";
import { Auth, Confirm } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  toast,
} from "xanos/ui";
import {
  createSocialPost,
  deleteSocialPost,
  listConnectedSocialPages,
  type ConnectedSocialPage,
} from "../../actions";
import { SocialPostModel } from "../../db";

export default function SocialPostsPage() {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? null;

  const [selectedPageId, setSelectedPageId] = useState("");
  const [message, setMessage] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const pagesState = useSync(
    () => listConnectedSocialPages({ orgId }),
    [orgId],
  );
  const pages = pagesState.data ?? [];

  useEffect(() => {
    if (!selectedPageId && pages[0]?.pageId) {
      setSelectedPageId(pages[0].pageId);
    }
  }, [pages, selectedPageId]);

  const postsState = useSync(async () => {
    if (!orgId) return [];
    const rows = await SocialPostModel.find({
      where: { organization: orgId },
      order: { id: "desc" },
      limit: { take: 50, skip: 0 },
    });
    return Array.isArray(rows) ? rows : [];
  }, [orgId]);

  const handleSubmit = async (mode: "now" | "schedule" | "draft") => {
    const page = pages.find(
      (p: ConnectedSocialPage) => p.pageId === selectedPageId,
    );
    if (!page) {
      toast.add({
        title: "Please connect and select a Facebook Page first.",
        type: "error",
      });
      return;
    }
    if (mode === "schedule" && !scheduledAt) {
      toast.add({
        title: "Please pick a future date & time to schedule.",
        type: "error",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await createSocialPost({
        orgId,
        branchId,
        userId: user?.id ?? null,
        pageId: page.pageId,
        pageName: page.name,
        message,
        linkUrl,
        mediaUrl,
        mode,
        scheduledAt: mode === "schedule" ? scheduledAt : null,
      });
      if (!res.ok) {
        toast.add({
          title: res.error || "Could not create post.",
          type: "error",
        });
      } else {
        toast.add({
          title:
            mode === "now"
              ? "Post published to Facebook!"
              : mode === "schedule"
                ? "Post scheduled on Facebook!"
                : "Draft saved.",
          type: "success",
        });
        setMessage("");
        setLinkUrl("");
        setMediaUrl("");
        setScheduledAt("");
        await postsState.reload();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (post: any) => {
    const isRemote =
      Boolean(post.externalPostId) &&
      (post.status === "published" || post.status === "scheduled");
    const ok = await Confirm.danger({
      title: "Delete Post",
      description: isRemote
        ? "This will delete the post from both Xanifly and Facebook Page."
        : "This will permanently remove this post from Xanifly.",
    });
    if (!ok) return;
    setDeletingId(Number(post.id));
    try {
      const res = await deleteSocialPost({
        orgId,
        postId: Number(post.id),
        deleteFromPlatform: true,
      });
      if (!res.ok) {
        toast.add({
          title: res.error || "Could not delete post.",
          type: "error",
        });
      } else {
        toast.add({
          title: res.warning
            ? `Removed locally (Facebook: ${res.warning})`
            : isRemote
              ? "Post deleted from Facebook & Xanifly."
              : "Post deleted.",
          type: res.warning ? "warning" : "success",
        });
        await postsState.reload();
      }
    } finally {
      setDeletingId(null);
    }
  };

  if (!workspace) return null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Posts & Scheduler</h1>
        <p className="text-sm text-muted-foreground">
          Compose and publish text, link, or photo posts directly to your Facebook Page.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Create New Post</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Target Page</Label>
              <Select
                value={selectedPageId}
                onValueChange={(v) => setSelectedPageId(String(v ?? ""))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select connected Facebook Page">
                    {pages.find(
                      (p: ConnectedSocialPage) => p.pageId === selectedPageId,
                    )?.name ?? undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {pages.map((p: ConnectedSocialPage) => (
                    <SelectItem key={p.pageId} value={p.pageId}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="schedule-at">Schedule Time (optional)</Label>
              <Input
                id="schedule-at"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="post-message">Post Caption</Label>
            <Textarea
              id="post-message"
              rows={4}
              placeholder="Write your post caption..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="media-url" className="flex items-center gap-1.5">
                <ImageIcon className="size-3.5" /> Image URL (optional)
              </Label>
              <Input
                id="media-url"
                placeholder="https://... (public image URL)"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="link-url" className="flex items-center gap-1.5">
                <Link2 className="size-3.5" /> Link URL (optional)
              </Label>
              <Input
                id="link-url"
                placeholder="https://..."
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              disabled={submitting}
              onClick={() => void handleSubmit("draft")}
            >
              Save Draft
            </Button>
            <Button
              variant="secondary"
              disabled={submitting || !scheduledAt}
              onClick={() => void handleSubmit("schedule")}
            >
              <Clock className="mr-2 size-4" />
              Schedule
            </Button>
            <Button
              disabled={submitting || pages.length === 0}
              onClick={() => void handleSubmit("now")}
            >
              <Send className="mr-2 size-4" />
              Publish Now
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold">Recent Posts</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {(postsState.data ?? []).length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No posts yet. Create your first post above.
            </p>
          ) : (
            (postsState.data ?? []).map((post: any) => (
              <div
                key={post.id}
                className="flex flex-col gap-2 rounded-xl border border-border/70 p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex min-w-0 gap-3">
                  {post.mediaUrl && (
                    <img
                      src={post.mediaUrl}
                      alt=""
                      className="size-16 shrink-0 rounded-lg object-cover"
                    />
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold">
                        {post.sourceLabel || post.sourceId}
                      </span>
                      <Badge
                        variant={
                          post.status === "published"
                            ? "default"
                            : post.status === "failed"
                              ? "destructive"
                              : "secondary"
                        }
                        className="text-[10px] capitalize"
                      >
                        {post.status}
                      </Badge>
                    </div>
                    <p className="line-clamp-3 text-sm text-foreground">
                      {post.message}
                    </p>
                    {post.errorMessage && (
                      <p className="text-xs text-destructive">{post.errorMessage}</p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                  <div className="text-right text-xs text-muted-foreground">
                    {post.publishedAt
                      ? new Date(post.publishedAt).toLocaleString()
                      : post.scheduledAt
                        ? `Scheduled: ${new Date(post.scheduledAt).toLocaleString()}`
                        : post.createdAt
                          ? new Date(post.createdAt).toLocaleString()
                          : ""}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    disabled={deletingId === Number(post.id)}
                    onClick={() => void handleDelete(post)}
                    title="Delete post"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
