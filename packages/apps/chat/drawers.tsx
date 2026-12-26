import { useState } from "react";
import { Loader2, Pencil, Plus, Search, Trash2, Zap } from "lucide-react";
import { useSync } from "xansync";
import {
  Auth,
  Confirm,
  Drawer,
  type AppDrawerComponentProps,
  type AppDrawerConfig,
} from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
  toast,
} from "xanos/ui";
import {
  ChatCannedReplyModel,
  ChatConversationModel,
  ChatMessageModel,
  type ConversationChannel,
} from "./db";
import { CHANNEL_LIST, CHANNEL_META, type CallMeta } from "./lib/chatMeta";
import { chatPermission } from "./permission";

function NewConversationDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<
  { defaultChannel?: ConversationChannel },
  { conversationId: number } | void
>) {
  const workspace = useUserBranchWorkspace();
  const [channel, setChannel] = useState<ConversationChannel>(
    props.defaultChannel ?? "whatsapp",
  );
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactHandle, setContactHandle] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const [firstMessage, setFirstMessage] = useState("");
  const [aiEnabled, setAiEnabled] = useState(true);
  const [isCall, setIsCall] = useState(props.defaultChannel === "call");
  const [callStatus, setCallStatus] = useState<CallMeta["status"]>("missed");
  const [callDuration, setCallDuration] = useState("0");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim()) return;
    setSaving(true);
    try {
      const now = new Date();
      const effectiveChannel: ConversationChannel = isCall ? channel : channel;
      const preview = isCall
        ? `${callStatus === "missed" ? "Missed call" : "Incoming call"} · ${CHANNEL_META[effectiveChannel].label}`
        : firstMessage.trim() || `New ${CHANNEL_META[effectiveChannel].label} conversation`;

      const createdRaw: any = await ChatConversationModel.create({
        data: {
          organization: workspace.org.id,
          branch: workspace.branch.id,
          channel: effectiveChannel,
          sourceLabel: sourceLabel.trim() || null,
          contactName: contactName.trim(),
          contactPhone: contactPhone.trim() || null,
          contactHandle: contactHandle.trim() || null,
          status: "open",
          aiEnabled,
          unreadCount: 1,
          lastMessagePreview: preview.slice(0, 240),
          lastMessageAt: now,
        },
      });
      const created = Array.isArray(createdRaw) ? createdRaw[0] : createdRaw;
      const convId = Number(created?.id ?? 0);
      if (convId > 0) {
        if (isCall) {
          const meta: CallMeta = {
            direction: "inbound",
            status: callStatus,
            durationSec: Math.max(0, Number(callDuration) || 0),
            channel: effectiveChannel,
            phone: contactPhone.trim() || undefined,
          };
          await ChatMessageModel.create({
            data: {
              organization: workspace.org.id,
              conversation: convId,
              direction: "inbound",
              senderType: "system",
              senderName: contactName.trim(),
              type: "call_log",
              body: preview,
              metaJson: JSON.stringify(meta),
            },
          });
        } else if (firstMessage.trim()) {
          await ChatMessageModel.create({
            data: {
              organization: workspace.org.id,
              conversation: convId,
              direction: "inbound",
              senderType: "customer",
              senderName: contactName.trim(),
              type: "text",
              body: firstMessage.trim(),
            },
          });
        }
      }
      toast.add({
        title: `Conversation created (${CHANNEL_META[effectiveChannel].label}).`,
        type: "success",
      });
      success(convId > 0 ? { conversationId: convId } : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <Label>Source Channel</Label>
            <Select
              value={channel}
              onValueChange={(v) => {
                const next = (v as ConversationChannel) || "whatsapp";
                setChannel(next);
                if (next === "call") setIsCall(true);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>{CHANNEL_META[channel].label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {CHANNEL_LIST.map((ch) => (
                  <SelectItem key={ch} value={ch}>
                    {CHANNEL_META[ch].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Contact Name *</Label>
            <Input
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="e.g. Rahim Ahmed"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Phone Number</Label>
              <Input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+880 17XX..."
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Handle / Email / ID</Label>
              <Input
                value={contactHandle}
                onChange={(e) => setContactHandle(e.target.value)}
                placeholder="@username or email"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Source Account (optional)</Label>
            <Input
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="e.g. Main FB Page / SIP +88096..."
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2.5">
            <div>
              <div className="text-xs font-medium">Log as Incoming Call</div>
              <div className="text-[11px] text-muted-foreground">
                Simulate a voice call log inside the inbox
              </div>
            </div>
            <Switch checked={isCall} onCheckedChange={setIsCall} />
          </div>

          {isCall ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Call Status</Label>
                <Select
                  value={callStatus}
                  onValueChange={(v) =>
                    setCallStatus((v as CallMeta["status"]) || "missed")
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{callStatus}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="missed">Missed</SelectItem>
                    <SelectItem value="answered">Answered</SelectItem>
                    <SelectItem value="voicemail">Voicemail</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Duration (seconds)</Label>
                <Input
                  type="number"
                  min="0"
                  value={callDuration}
                  onChange={(e) => setCallDuration(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label>Initial Message</Label>
              <Textarea
                rows={3}
                value={firstMessage}
                onChange={(e) => setFirstMessage(e.target.value)}
                placeholder="Type incoming customer message to test..."
              />
            </div>
          )}

          <div className="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2.5">
            <div>
              <div className="text-xs font-medium">AI Auto-Reply Enabled</div>
              <div className="text-[11px] text-muted-foreground">
                Agents can toggle AI off anytime to take over
              </div>
            </div>
            <Switch checked={aiEnabled} onCheckedChange={setAiEnabled} />
          </div>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Create Conversation
        </Button>
      </div>
    </form>
  );
}

function CannedReplyDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<{ item?: any | null }, void>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.item ?? null;
  const [shortcut, setShortcut] = useState(existing?.shortcut ?? "/");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [category, setCategory] = useState(existing?.category ?? "General");
  const [body, setBody] = useState(existing?.body ?? "");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const normalizedShortcut = shortcut.trim().startsWith("/")
      ? shortcut.trim().toLowerCase()
      : `/${shortcut.trim().toLowerCase()}`;
    setSaving(true);
    try {
      const data = {
        organization: workspace.org.id,
        shortcut: normalizedShortcut || "/reply",
        title: title.trim(),
        category: category.trim() || "General",
        body: body.trim(),
      };
      if (existing?.id) {
        await ChatCannedReplyModel.update({
          where: { id: Number(existing.id) },
          data,
        });
        toast.add({ title: "Quick reply updated.", type: "success" });
      } else {
        await ChatCannedReplyModel.create({ data });
        toast.add({ title: "Quick reply created.", type: "success" });
      }
      success();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Shortcut *</Label>
              <Input
                value={shortcut}
                onChange={(e) => setShortcut(e.target.value)}
                placeholder="/delivery"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Category</Label>
              <Input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Sales, Delivery..."
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Title *</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Delivery Time & Charge"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Message Body *</Label>
            <Textarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type your reusable response..."
              required
            />
          </div>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Create Reply"}
        </Button>
      </div>
    </form>
  );
}

function LogCallDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<
  {
    conversationId: number;
    contactName: string;
    channel: ConversationChannel;
    phone?: string | null;
  },
  void
>) {
  const workspace = useUserBranchWorkspace();
  const user = Auth.data();
  const [status, setStatus] = useState<CallMeta["status"]>("completed");
  const [durationSec, setDurationSec] = useState("65");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const chMeta = CHANNEL_META[props.channel];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const meta: CallMeta = {
        direction: "outbound",
        status,
        durationSec: Math.max(0, Number(durationSec) || 0),
        channel: props.channel,
        phone: props.phone ?? undefined,
      };
      const summary = note.trim() || `${chMeta.callLabel} (${status})`;
      await ChatMessageModel.create({
        data: {
          organization: workspace.org.id,
          conversation: props.conversationId,
          direction: "outbound",
          senderType: "agent",
          senderName: user?.name ?? "Agent",
          type: "call_log",
          body: summary,
          metaJson: JSON.stringify(meta),
        },
      });
      await ChatConversationModel.update({
        where: { id: props.conversationId },
        data: {
          lastMessagePreview: `Outbound call · ${status}`,
          lastMessageAt: new Date(),
        },
      });
      toast.add({
        title: `Call logged via ${chMeta.label}.`,
        type: "success",
      });
      success();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="rounded-lg border bg-muted/20 p-3 text-xs">
            <div className="font-semibold">{chMeta.callLabel}</div>
            <div className="mt-0.5 text-muted-foreground">
              {props.contactName}
              {props.phone ? ` · ${props.phone}` : ""}
            </div>
            <div className="mt-2 text-[11px] text-muted-foreground">
              {chMeta.callNote}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Call Outcome</Label>
              <Select
                value={status}
                onValueChange={(v) =>
                  setStatus((v as CallMeta["status"]) || "completed")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{status}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="no_answer">No Answer</SelectItem>
                  <SelectItem value="voicemail">Voicemail</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Duration (seconds)</Label>
              <Input
                type="number"
                min="0"
                value={durationSec}
                onChange={(e) => setDurationSec(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Call Summary / Note</Label>
            <Textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional summary of the call..."
            />
          </div>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Log Outbound Call
        </Button>
      </div>
    </form>
  );
}

export const chatDrawers: Record<string, AppDrawerConfig<any, any>> = {
  new_conversation: {
    title: "New / Simulate Conversation",
    description:
      "Start a conversation or simulate an incoming social message or call.",
    size: "md",
    permission: "reply",
    component: NewConversationDrawerContent,
  },
  canned_reply: {
    title: "Quick Reply Template",
    description: "Create reusable responses triggered with / in chat.",
    size: "md",
    permission: "manage",
    component: CannedReplyDrawerContent,
  },
  log_call: {
    title: "Call Action",
    description:
      "Place or log a channel-native call (SIP Trunk integration pending).",
    size: "md",
    permission: "reply",
    component: LogCallDrawerContent,
  },
};
