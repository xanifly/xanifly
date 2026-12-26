"use client";

import { useEffect, useState } from "react";
import { useSync } from "xansync";
import { Eye, EyeOff, MessageSquareReply, Sparkles } from "lucide-react";
import { Auth, Socket } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
} from "xanos/ui";
import {
  draftAiCommentReply,
  replySocialComment,
  toggleSocialCommentHidden,
} from "../../actions";
import { SocialCommentModel } from "../../db";

export default function SocialCommentsPage() {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [tab, setTab] = useState<"all" | "pending" | "replied" | "hidden">("all");
  const [draftReplies, setDraftReplies] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const commentsState = useSync(async () => {
    if (!orgId) return [];
    const where: Record<string, any> = { organization: orgId };
    if (tab !== "all") where.status = tab;
    const rows = await SocialCommentModel.find({
      where,
      order: { id: "desc" },
      limit: { take: 80, skip: 0 },
    });
    return Array.isArray(rows) ? rows : [];
  }, [orgId, tab]);

  useEffect(() => {
    if (!orgId) return;
    const unsub = Socket.on("social:comment_new", () => {
      void commentsState.reload();
    });
    return () => {
      unsub();
    };
  }, [orgId, commentsState.reload]);

  const handleReply = async (commentId: number) => {
    const text = (draftReplies[commentId] ?? "").trim();
    if (!text) return;
    setBusyId(commentId);
    try {
      const res = await replySocialComment({
        orgId,
        userId: user?.id ?? null,
        commentId,
        message: text,
      });
      if (!res.ok) {
        toast.add({
          title: res.error || "Failed to send reply.",
          type: "error",
        });
      } else {
        toast.add({ title: "Reply posted to Facebook!", type: "success" });
        setDraftReplies((prev) => ({ ...prev, [commentId]: "" }));
        await commentsState.reload();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleHide = async (commentId: number, hide: boolean) => {
    setBusyId(commentId);
    try {
      const res = await toggleSocialCommentHidden({
        orgId,
        commentId,
        hide,
      });
      if (!res.ok) {
        toast.add({
          title: res.error || "Failed to update comment visibility.",
          type: "error",
        });
      } else {
        toast.add({
          title: hide ? "Comment hidden." : "Comment visible again.",
          type: "success",
        });
        await commentsState.reload();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDraftAi = async (commentId: number) => {
    setBusyId(commentId);
    try {
      const res = await draftAiCommentReply({ orgId, commentId });
      if (!res.ok || !res.reply) {
        toast.add({
          title: res.error || "Could not generate AI reply.",
          type: "error",
        });
      } else {
        setDraftReplies((prev) => ({ ...prev, [commentId]: res.reply! }));
      }
    } finally {
      setBusyId(null);
    }
  };

  if (!workspace) return null;
  const rows = commentsState.data ?? [];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Comments</h1>
          <p className="text-sm text-muted-foreground">
            Reply publicly or hide spam comments synced from your connected Facebook Pages.
          </p>
        </div>
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="replied">Replied</TabsTrigger>
            <TabsTrigger value="hidden">Hidden</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No comments found in this view yet. Incoming Facebook page comments will appear here in real time.
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((c: any) => (
            <Card key={c.id}>
              <CardContent className="flex flex-col gap-3 pt-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{c.authorName}</span>
                      <Badge
                        variant={
                          c.status === "replied"
                            ? "default"
                            : c.status === "hidden"
                              ? "destructive"
                              : "secondary"
                        }
                        className="text-[10px] capitalize"
                      >
                        {c.status}
                      </Badge>
                      {c.aiReplied && (
                        <Badge variant="outline" className="gap-1 text-[10px]">
                          <Sparkles className="size-3" /> AI Replied
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-foreground">{c.message}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Post ID: {c.externalPostId} ·{" "}
                      {c.createdAt ? new Date(c.createdAt).toLocaleString() : ""}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyId === c.id}
                    onClick={() => void handleToggleHide(c.id, !c.isHidden)}
                  >
                    {c.isHidden ? (
                      <>
                        <Eye className="mr-1.5 size-3.5" /> Unhide
                      </>
                    ) : (
                      <>
                        <EyeOff className="mr-1.5 size-3.5" /> Hide
                      </>
                    )}
                  </Button>
                </div>

                {c.replyText && (
                  <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs">
                    <span className="font-semibold">Reply: </span>
                    {c.replyText}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Write a public reply..."
                    value={draftReplies[c.id] ?? ""}
                    onChange={(e) =>
                      setDraftReplies((prev) => ({ ...prev, [c.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleReply(c.id);
                      }
                    }}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyId === c.id}
                    onClick={() => void handleDraftAi(c.id)}
                    title="Generate AI reply"
                  >
                    <Sparkles className="mr-1.5 size-3.5" />
                    AI Draft
                  </Button>
                  <Button
                    size="sm"
                    disabled={busyId === c.id || !(draftReplies[c.id] ?? "").trim()}
                    onClick={() => void handleReply(c.id)}
                  >
                    <MessageSquareReply className="mr-1.5 size-4" />
                    Reply
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
