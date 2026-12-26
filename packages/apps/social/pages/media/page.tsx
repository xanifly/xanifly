"use client";

import { useSync } from "xansync";
import { Copy, ExternalLink, Image as ImageIcon } from "lucide-react";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Button, Card, CardContent, Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, toast } from "xanos/ui";
import { SocialPostModel } from "../../db";

export default function SocialMediaLibraryPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const mediaState = useSync(async () => {
    if (!orgId) return [];
    const rows = await SocialPostModel.find({
      where: { organization: orgId },
      select: { id: true, mediaUrl: true, message: true, sourceLabel: true, createdAt: true },
      order: { id: "desc" },
      limit: { take: 120, skip: 0 },
    });
    const seen = new Set<string>();
    const items: Array<{ id: number; url: string; caption: string; page: string }> = [];
    for (const r of Array.isArray(rows) ? rows : []) {
      const url = String(r.mediaUrl ?? "").trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      items.push({
        id: Number(r.id),
        url,
        caption: String(r.message ?? "").slice(0, 80),
        page: String(r.sourceLabel ?? "Social Page"),
      });
    }
    return items;
  }, [orgId]);

  if (!workspace) return null;
  const items = mediaState.data ?? [];

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.add({ title: "Image URL copied.", type: "success" });
    } catch {
      toast.add({ title: "Could not copy URL.", type: "error" });
    }
  };

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImageIcon className="size-5" />
              </EmptyMedia>
              <EmptyTitle>No media yet</EmptyTitle>
              <EmptyDescription>
                Images used in your published, scheduled, or draft social posts will automatically appear here for reuse.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <Card key={item.id} className="overflow-hidden py-0">
          <img
            src={item.url}
            alt={item.caption || "Social media"}
            className="h-44 w-full object-cover"
          />
          <CardContent className="flex flex-col gap-2 p-3">
            <p className="line-clamp-2 text-xs text-foreground">
              {item.caption || "Untitled media"}
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[10.5px] text-muted-foreground">
                {item.page}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  title="Copy URL"
                  onClick={() => void handleCopy(item.url)}
                >
                  <Copy className="size-3.5" />
                </Button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  title="Open image"
                >
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
