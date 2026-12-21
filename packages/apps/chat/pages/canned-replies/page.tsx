import { Pencil, Plus, Trash2, Zap } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { ChatCannedReplyModel } from "../../db";
import { chatPermission } from "../../permission";

export default function ChatCannedRepliesPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = chatPermission.has("manage");
  const canDelete = chatPermission.has("delete");

  const state = useSync(async () => {
    if (!orgId) return [] as any[];
    return ChatCannedReplyModel.find({
      where: { organization: orgId },
      order: { shortcut: "asc" },
    });
  }, [orgId]);

  const replies = state.data ?? [];

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Quick Replies"
        description="Reusable message templates for faster customer responses"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "chat:canned_reply",
                  { item: null },
                  { onSuccess: () => void state.reload() },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              Add Template
            </Button>
          )
        }
      />

      {replies.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Zap />
            </EmptyMedia>
            <EmptyTitle>No quick replies yet</EmptyTitle>
            <EmptyDescription>
              Create shortcuts like /price, /delivery, or /return to answer
              common questions in one click.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-28">Shortcut</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="hidden md:table-cell">Preview</TableHead>
                {(canManage || canDelete) && (
                  <TableHead className="w-24 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {replies.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium">
                      {r.shortcut}
                    </code>
                  </TableCell>
                  <TableCell className="text-xs font-medium">{r.title}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px]">
                      {r.category || "General"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden max-w-xs truncate text-xs text-muted-foreground md:table-cell">
                    {r.body}
                  </TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {canManage && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() =>
                              Drawer.open(
                                "chat:canned_reply",
                                { item: r },
                                { onSuccess: () => void state.reload() },
                              )
                            }
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              void Confirm.danger({
                                title: `Delete ${r.shortcut}?`,
                                onConfirm: async () => {
                                  await ChatCannedReplyModel.delete({
                                    where: { id: Number(r.id) },
                                  });
                                  toast.add({
                                    title: "Template deleted.",
                                    type: "success",
                                  });
                                  await state.reload();
                                },
                              })
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
