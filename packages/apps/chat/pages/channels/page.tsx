import { useState } from "react";
import {
  Bot,
  Check,
  Copy,
  MessageSquare,
} from "lucide-react";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  SectionPageHeader,
  Switch,
  toast,
} from "xanos/ui";
import { CHANNEL_LIST, CHANNEL_META } from "../../lib/chatMeta";

export default function ChatChannelsPage() {
  const workspace = useUserBranchWorkspace();
  const [widgetColor, setWidgetColor] = useState("#0ea5e9");
  const [welcomeMsg, setWelcomeMsg] = useState(
    "Hi! How can we help you today?",
  );
  const [widgetEnabled, setWidgetEnabled] = useState(true);
  const [globalAiEnabled, setGlobalAiEnabled] = useState(true);
  const [copied, setCopied] = useState(false);

  if (!workspace) return null;

  const embedCode = `<script src="https://cdn.xanifly.com/chat-widget.js" data-org="${workspace.org.oid}" data-color="${widgetColor}" data-welcome="${welcomeMsg.replace(/"/g, "&quot;")}" async></script>`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(embedCode);
      setCopied(true);
      toast.add({ title: "Embed code copied.", type: "success" });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.add({ title: "Could not copy code.", type: "error" });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Channels & AI Setup"
        description="Connect social channels, SIP trunk numbers, embeddable Web Chat & AI auto-reply"
      />

      {/* Channels Grid */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {CHANNEL_LIST.map((chKey) => {
          const meta = CHANNEL_META[chKey];
          const Icon = meta.icon;
          const isWeb = chKey === "web";

          return (
            <Card key={chKey} className="gap-0 py-0">
              <CardContent className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex size-9 items-center justify-center rounded-lg border ${meta.badgeClass}`}
                    >
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold">{meta.label}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {meta.shortLabel}
                      </div>
                    </div>
                  </div>
                  <Badge
                    variant={isWeb ? "default" : "outline"}
                    className="text-[10px]"
                  >
                    {isWeb ? (widgetEnabled ? "Active" : "Paused") : "Ready Soon"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {meta.integrationNote}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Web Chat Widget Customizer + Live Preview */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm font-semibold">
                Web Chat Widget &amp; Embed Code
              </CardTitle>
              <CardDescription className="text-xs">
                Use on your Xanifly store or paste this snippet into any
                external website
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Enabled</span>
              <Switch
                checked={widgetEnabled}
                onCheckedChange={setWidgetEnabled}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-7">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Brand Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={widgetColor}
                      onChange={(e) => setWidgetColor(e.target.value)}
                      className="h-9 w-12 cursor-pointer rounded-md border bg-background p-1"
                    />
                    <Input
                      value={widgetColor}
                      onChange={(e) => setWidgetColor(e.target.value)}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Welcome Message</Label>
                  <Input
                    value={welcomeMsg}
                    onChange={(e) => setWelcomeMsg(e.target.value)}
                    placeholder="Hi! How can we help?"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label>Embed Script</Label>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void handleCopy()}
                  >
                    {copied ? (
                      <Check className="mr-1 size-3 text-emerald-500" />
                    ) : (
                      <Copy className="mr-1 size-3" />
                    )}
                    {copied ? "Copied" : "Copy Code"}
                  </Button>
                </div>
                <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed text-foreground">
                  {embedCode}
                </pre>
              </div>
            </div>

            {/* Live Widget Preview */}
            <div className="relative flex min-h-[220px] flex-col items-end justify-end rounded-xl border bg-muted/20 p-5 lg:col-span-5">
              <span className="absolute left-3 top-3 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Live Preview
              </span>
              <div className="mb-3 max-w-[220px] rounded-2xl rounded-br-sm border bg-card px-3.5 py-2.5 text-xs shadow-sm">
                {welcomeMsg || "Hi! How can we help?"}
              </div>
              <button
                type="button"
                className="flex size-12 items-center justify-center rounded-full text-white shadow-lg transition-transform hover:scale-105"
                style={{ backgroundColor: widgetColor }}
                title="Web Chat Widget Preview"
              >
                <MessageSquare className="size-5" />
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI Auto-Reply Readiness Card */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400">
                <Bot className="size-4" />
              </span>
              <div>
                <CardTitle className="text-sm font-semibold">
                  AI Auto-Reply &amp; Agent Handoff
                </CardTitle>
                <CardDescription className="text-xs">
                  AI responds automatically on new chats; replying manually
                  pauses AI instantly
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {globalAiEnabled ? "Default On" : "Default Off"}
              </span>
              <Switch
                checked={globalAiEnabled}
                onCheckedChange={setGlobalAiEnabled}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            LLM provider connection (OpenAI / Gemini), product catalog tool
            lookup, and order creation permissions will be wired up in the next
            integration phase.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
