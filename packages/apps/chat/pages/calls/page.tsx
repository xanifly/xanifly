import { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Phone,
  PhoneMissed,
  Plus,
} from "lucide-react";
import { useSync } from "xansync";
import { Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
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
} from "xanos/ui";
import {
  ChatConversationModel,
  ChatMessageModel,
  type ConversationChannel,
} from "../../db";
import {
  CHANNEL_META,
  formatDuration,
  formatRelativeTime,
  parseJsonSafe,
  type CallMeta,
} from "../../lib/chatMeta";
import { chatPermission } from "../../permission";

export default function ChatCallsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canReply = chatPermission.has("reply");

  const state = useSync(async () => {
    if (!orgId) return { calls: [] as any[], convMap: new Map<number, any>() };
    const [calls, convs] = await Promise.all([
      ChatMessageModel.find({
        where: { organization: orgId, type: "call_log" },
        order: { createdAt: "desc" },
        limit: { take: 150 },
      }),
      ChatConversationModel.find({
        where: { organization: orgId },
        limit: { take: 200 },
      }),
    ]);
    const convMap = new Map<number, any>();
    for (const c of convs) convMap.set(Number(c.id), c);
    return { calls, convMap };
  }, [orgId]);

  const calls = state.data?.calls ?? [];
  const convMap = state.data?.convMap ?? new Map<number, any>();

  const stats = useMemo(() => {
    let inbound = 0;
    let outbound = 0;
    let missed = 0;
    let totalSec = 0;
    for (const msg of calls) {
      const meta = parseJsonSafe<CallMeta>(msg.metaJson, {
        direction: msg.direction === "outbound" ? "outbound" : "inbound",
        status: "answered",
        durationSec: 0,
        channel: "call",
      });
      if (meta.direction === "inbound") inbound++;
      else outbound++;
      if (meta.status === "missed" || meta.status === "no_answer") missed++;
      totalSec += Number(meta.durationSec || 0);
    }
    return { inbound, outbound, missed, totalSec };
  }, [calls]);

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Call Logs"
        description="Unified inbound, outbound & missed calls across SIP Trunk and social channels"
        actions={
          canReply && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "chat:new_conversation",
                  { defaultChannel: "call" },
                  { onSuccess: () => void state.reload() },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              Simulate Call
            </Button>
          )
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Total Calls</span>
            <div className="mt-1 font-mono text-2xl font-bold">
              {calls.length}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Inbound</span>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.inbound}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Outbound</span>
            <div className="mt-1 font-mono text-2xl font-bold text-sky-600 dark:text-sky-400">
              {stats.outbound}
            </div>
          </CardContent>
        </Card>
        <Card className="py-0">
          <CardContent className="p-4">
            <span className="text-xs text-muted-foreground">Missed</span>
            <div className="mt-1 font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
              {stats.missed}
            </div>
          </CardContent>
        </Card>
      </div>

      {calls.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Phone />
            </EmptyMedia>
            <EmptyTitle>No call logs yet</EmptyTitle>
            <EmptyDescription>
              Once your SIP Trunk or WhatsApp Calling is connected, all call
              records will appear here and in the main Inbox.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Time</TableHead>
                {canReply && (
                  <TableHead className="w-28 text-right">Action</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {calls.map((msg: any) => {
                const convId = extractRelationId(msg.conversation);
                const conv = convMap.get(convId);
                const meta = parseJsonSafe<CallMeta>(msg.metaJson, {
                  direction: msg.direction === "outbound" ? "outbound" : "inbound",
                  status: "answered",
                  durationSec: 0,
                  channel: (conv?.channel as ConversationChannel) ?? "call",
                });
                const chMeta = CHANNEL_META[meta.channel] ?? CHANNEL_META.call;
                const isMissed =
                  meta.status === "missed" || meta.status === "no_answer";
                const DirIcon = isMissed
                  ? PhoneMissed
                  : meta.direction === "outbound"
                    ? ArrowUpRight
                    : ArrowDownLeft;

                return (
                  <TableRow key={msg.id}>
                    <TableCell>
                      <div className="text-xs font-medium">
                        {conv?.contactName ?? msg.senderName ?? "Unknown"}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {meta.phone || conv?.contactPhone || "—"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${chMeta.badgeClass}`}
                      >
                        {chMeta.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center gap-1 text-xs capitalize ${
                          isMissed
                            ? "font-medium text-rose-600 dark:text-rose-400"
                            : "text-foreground"
                        }`}
                      >
                        <DirIcon className="size-3.5" />
                        {meta.direction} · {meta.status.replace("_", " ")}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {formatDuration(meta.durationSec)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatRelativeTime(msg.createdAt)}
                    </TableCell>
                    {canReply && (
                      <TableCell className="text-right">
                        {convId > 0 && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              Drawer.open(
                                "chat:log_call",
                                {
                                  conversationId: convId,
                                  contactName: String(
                                    conv?.contactName ?? "Contact",
                                  ),
                                  channel: meta.channel,
                                  phone:
                                    meta.phone || conv?.contactPhone || null,
                                },
                                { onSuccess: () => void state.reload() },
                              )
                            }
                          >
                            Callback
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
