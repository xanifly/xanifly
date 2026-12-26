import { useState } from "react";
import { Loader2, Pencil, Plus, Search, Trash2, Zap } from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import {
  Auth,
  Confirm,
  Drawer,
  fetchOrgIntegrations,
  orgBranchHref,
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
import { CHANNEL_META, type CallMeta } from "./lib/chatMeta";
import { normalizePhone } from "./lib/phone";
import { chatPermission } from "./permission";

const OUTBOUND_CHANNELS: ConversationChannel[] = ["whatsapp", "sms"];

function NewConversationDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<
  { defaultChannel?: ConversationChannel },
  { conversationId: number } | void
>) {
  const workspace = useUserBranchWorkspace();
  const user = Auth.data();
  const orgId = workspace?.org.id ?? 0;
  const connState = useSync(
    () => (orgId ? fetchOrgIntegrations(orgId) : Promise.resolve([])),
    [orgId],
  );
  const connectedIds = new Set(
    (Array.isArray(connState.data) ? connState.data : []).map((c: any) =>
      String(c.integrationId ?? ""),
    ),
  );
  const availableChannels: ConversationChannel[] = OUTBOUND_CHANNELS.filter(
    (ch) =>
      ch === "whatsapp"
        ? connectedIds.has("whatsapp")
        : connectedIds.has("sms-gateway"),
  );
  const hasAnyConnected = availableChannels.length > 0;

  const initialChannel: ConversationChannel =
    props.defaultChannel === "sms" ? "sms" : "whatsapp";
  const [channel, setChannel] = useState<ConversationChannel>(initialChannel);
  const effectiveChannel: ConversationChannel = availableChannels.includes(channel)
    ? channel
    : (availableChannels[0] ?? "whatsapp");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [firstMessage, setFirstMessage] = useState("");
  const [saving, setSaving] = useState(false);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAnyConnected) return;
    const cleanPhone = normalizePhone(contactPhone) || contactPhone.trim();
    const cleanName = contactName.trim() || cleanPhone;
    if (!cleanPhone) {
      toast.add({ title: "Phone number is required.", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const now = new Date();
      const body = firstMessage.trim();

      // Reuse existing conversation for same phone + channel if found
      const existing: any = await ChatConversationModel.findOne({
        where: {
          organization: workspace.org.id,
          channel: effectiveChannel,
          contactPhone: cleanPhone,
        },
      }).catch(() => null);

      let convId = Number(existing?.id ?? 0);
      if (!convId) {
        const createdRaw: any = await ChatConversationModel.create({
          data: {
            organization: workspace.org.id,
            branch: workspace.branch.id,
            channel: effectiveChannel,
            contactName: cleanName,
            contactPhone: cleanPhone,
            contactHandle: cleanPhone,
            status: "open",
            aiEnabled: true,
            unreadCount: 0,
            lastMessagePreview:
              body.slice(0, 240) ||
              `New ${CHANNEL_META[effectiveChannel].label} chat`,
            lastMessageAt: now,
          },
        });
        const created = Array.isArray(createdRaw) ? createdRaw[0] : createdRaw;
        convId = Number(created?.id ?? 0);
      }

      if (convId > 0 && body) {
        await ChatMessageModel.create({
          data: {
            organization: workspace.org.id,
            conversation: convId,
            direction: "outbound",
            senderType: "agent",
            senderName: String(user?.name || "Agent"),
            type: "text",
            body,
          },
        });
        await ChatConversationModel.update({
          where: { id: convId },
          data: {
            status: "open",
            lastMessagePreview: body.slice(0, 240),
            lastMessageAt: now,
          },
        });
      }

      success(convId > 0 ? { conversationId: convId } : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        {connState.isLoading && !connState.data ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : !hasAnyConnected ? (
          <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="text-sm font-semibold">
              No outbound channel connected
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              Connect <strong>WhatsApp</strong> or <strong>SMS Gateway</strong>{" "}
              in Integrations to start a new outbound conversation.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                close();
                navigate(
                  `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/settings/integrations`,
                );
              }}
            >
              Open Integrations
            </Button>
          </div>
        ) : (
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <Label>Channel</Label>
            <Select
              value={effectiveChannel}
              onValueChange={(v) =>
                setChannel(v === "sms" ? "sms" : "whatsapp")
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue>{CHANNEL_META[effectiveChannel].label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {availableChannels.map((ch) => {
                  const Icon = CHANNEL_META[ch].icon;
                  return (
                    <SelectItem key={ch} value={ch}>
                      <span className="flex items-center gap-2">
                        <Icon className="size-4 shrink-0" />
                        {CHANNEL_META[ch].label}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Phone Number *</Label>
            <Input
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="e.g. 017XXXXXXXX"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Contact Name</Label>
            <Input
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="e.g. Rahim Uddin"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>First Message (optional)</Label>
            <Textarea
              rows={3}
              value={firstMessage}
              onChange={(e) => setFirstMessage(e.target.value)}
              placeholder="Write a message to start the conversation..."
            />
          </div>
        </div>
        )}
      </ScrollArea>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || !hasAnyConnected}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          Start Chat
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
    title: "New Chat",
    description:
      "Start or resume an outbound WhatsApp or SMS conversation by phone number.",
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
