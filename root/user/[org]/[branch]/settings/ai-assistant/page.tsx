import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  BookOpen,
  Bot,
  CheckCircle2,
  Loader2,
  Radio,
  Sparkles,
} from "lucide-react";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useUserBranchWorkspace } from "@/hooks";

type AiAssistantConfig = {
  enabled: boolean;
  name: string;
  language: "auto" | "en" | "bn";
  tone: "professional" | "friendly" | "concise";
  greeting: string;
  instructions: string;
  useProductCatalog: boolean;
  useOrderLookup: boolean;
  useBranchInfo: boolean;
  knowledgeNotes: string;
  replyMode: "auto" | "business_hours" | "draft";
  activeChannels: string[];
  handoffRule: string;
};

const CHANNEL_OPTIONS = [
  { id: "pbx", label: "SIP / Cloud PBX (Voice)" },
  { id: "whatsapp", label: "WhatsApp Business" },
  { id: "messenger", label: "Facebook Messenger" },
  { id: "instagram", label: "Instagram DM" },
  { id: "telegram", label: "Telegram Bot" },
  { id: "live_chat", label: "Website Live Chat" },
] as const;

const LANGUAGE_LABELS: Record<AiAssistantConfig["language"], string> = {
  auto: "Auto-detect (English & Bengali)",
  en: "English",
  bn: "Bengali",
};

const TONE_LABELS: Record<AiAssistantConfig["tone"], string> = {
  professional: "Professional & Helpful",
  friendly: "Friendly & Conversational",
  concise: "Concise & Direct",
};

const REPLY_MODE_LABELS: Record<AiAssistantConfig["replyMode"], string> = {
  auto: "Auto-reply 24/7",
  business_hours: "Auto-reply during business hours",
  draft: "Suggest draft replies only",
};

const assistantSchema = xv.object({
  name: xv.string().min(1),
  greeting: xv.string().min(1),
});

function defaultConfig(orgName: string): AiAssistantConfig {
  return {
    enabled: true,
    name: `${orgName} Assistant`,
    language: "auto",
    tone: "professional",
    greeting: `Hello! Welcome to ${orgName}. How can I help you today?`,
    instructions:
      "Help customers find products, check stock availability, answer branch questions, and collect order details politely.",
    useProductCatalog: true,
    useOrderLookup: true,
    useBranchInfo: true,
    knowledgeNotes: "",
    replyMode: "auto",
    activeChannels: ["whatsapp", "messenger", "live_chat"],
    handoffRule:
      "Transfer to a human staff member if the customer requests a refund, reports an issue, or asks for a supervisor.",
  };
}

function storageKey(orgId: number) {
  return `xanifly_org_ai_${orgId}`;
}

export default function OrganizationAiAssistantSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const [config, setConfig] = useState<AiAssistantConfig>(() =>
    defaultConfig(workspace?.org.name || "Xanifly"),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;
  const orgName = workspace?.org.name ?? "Xanifly";

  useEffect(() => {
    if (!orgId || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(storageKey(orgId));
      if (raw) {
        setConfig({ ...defaultConfig(orgName), ...JSON.parse(raw) });
      } else {
        setConfig(defaultConfig(orgName));
      }
    } catch {
      setConfig(defaultConfig(orgName));
    }
  }, [orgId, orgName]);

  if (!workspace) return null;
  const { org } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can configure the AI assistant.
        </AlertDescription>
      </Alert>
    );
  }

  const toggleChannel = (channelId: string) => {
    setConfig((prev) => ({
      ...prev,
      activeChannels: prev.activeChannels.includes(channelId)
        ? prev.activeChannels.filter((id) => id !== channelId)
        : [...prev.activeChannels, channelId],
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const parsed = assistantSchema.parse({
        name: config.name.trim(),
        greeting: config.greeting.trim(),
      })!;

      const next: AiAssistantConfig = {
        ...config,
        name: parsed.name,
        greeting: parsed.greeting,
      };
      setConfig(next);

      if (typeof window !== "undefined") {
        window.localStorage.setItem(storageKey(org.id), JSON.stringify(next));
      }
      setSavedMsg("AI assistant configuration saved.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save AI assistant settings",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">AI Assistant</h2>
          <p className="text-sm text-muted-foreground">
            Set up an AI assistant for {org.name} to answer customer messages
            and PBX voice calls.
          </p>
        </div>
        <Badge variant={config.enabled ? "default" : "secondary"}>
          {config.enabled ? "Active" : "Paused"}
        </Badge>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      <Card className="shadow-none">
        <CardContent className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
              <Bot className="size-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="ai-enable-toggle">
                Enable AI Assistant for {org.name}
              </Label>
              <span className="text-xs text-muted-foreground">
                Automatically assist customers across connected channels using
                your catalog and policies.
              </span>
            </div>
          </div>
          <Switch
            id="ai-enable-toggle"
            checked={config.enabled}
            onCheckedChange={(v) =>
              setConfig((prev) => ({ ...prev, enabled: v }))
            }
          />
        </CardContent>
      </Card>

      <Tabs defaultValue="persona" className="flex flex-col gap-4">
        <TabsList variant="line">
          <TabsTrigger value="persona" className="px-3">
            Behavior &amp; Persona
          </TabsTrigger>
          <TabsTrigger value="knowledge" className="px-3">
            Knowledge &amp; Catalog
          </TabsTrigger>
          <TabsTrigger value="channels" className="px-3">
            Channels &amp; Handoff
          </TabsTrigger>
        </TabsList>

        <TabsContent value="persona">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-muted-foreground" />
                Assistant Identity &amp; Prompt
              </CardTitle>
              <CardDescription>
                Customize how your AI assistant introduces itself and responds
                to customers.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="ai-name">Assistant name</Label>
                  <Input
                    id="ai-name"
                    value={config.name}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, name: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Language</Label>
                  <Select
                    value={config.language}
                    onValueChange={(v) =>
                      v &&
                      setConfig((prev) => ({
                        ...prev,
                        language: v as AiAssistantConfig["language"],
                      }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {LANGUAGE_LABELS[config.language]}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      <SelectItem value="auto">
                        Auto-detect (English &amp; Bengali)
                      </SelectItem>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="bn">Bengali</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Tone</Label>
                  <Select
                    value={config.tone}
                    onValueChange={(v) =>
                      v &&
                      setConfig((prev) => ({
                        ...prev,
                        tone: v as AiAssistantConfig["tone"],
                      }))
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{TONE_LABELS[config.tone]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent className="shadow-none">
                      <SelectItem value="professional">
                        Professional &amp; Helpful
                      </SelectItem>
                      <SelectItem value="friendly">
                        Friendly &amp; Conversational
                      </SelectItem>
                      <SelectItem value="concise">
                        Concise &amp; Direct
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ai-greeting">Welcome greeting</Label>
                <Input
                  id="ai-greeting"
                  value={config.greeting}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, greeting: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ai-instructions">System instructions</Label>
                <Textarea
                  id="ai-instructions"
                  rows={4}
                  value={config.instructions}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      instructions: e.target.value,
                    }))
                  }
                  placeholder="Describe rules, sales guidelines, and response boundaries..."
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="knowledge">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="size-4 text-muted-foreground" />
                Workspace Data &amp; FAQs
              </CardTitle>
              <CardDescription>
                Control what business data your AI assistant can access when
                answering customers.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="ai-kb-catalog">
                    Product catalog &amp; live pricing
                  </Label>
                  <span className="text-xs text-muted-foreground">
                    Let the assistant look up products, stock status, and
                    pricing.
                  </span>
                </div>
                <Switch
                  id="ai-kb-catalog"
                  checked={config.useProductCatalog}
                  onCheckedChange={(v) =>
                    setConfig((prev) => ({ ...prev, useProductCatalog: v }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="ai-kb-orders">Order status lookup</Label>
                  <span className="text-xs text-muted-foreground">
                    Allow customers to check shipment and order updates by order
                    ID or phone.
                  </span>
                </div>
                <Switch
                  id="ai-kb-orders"
                  checked={config.useOrderLookup}
                  onCheckedChange={(v) =>
                    setConfig((prev) => ({ ...prev, useOrderLookup: v }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="ai-kb-branches">
                    Branch locations &amp; contact info
                  </Label>
                  <span className="text-xs text-muted-foreground">
                    Share branch addresses, phone numbers, and support contacts.
                  </span>
                </div>
                <Switch
                  id="ai-kb-branches"
                  checked={config.useBranchInfo}
                  onCheckedChange={(v) =>
                    setConfig((prev) => ({ ...prev, useBranchInfo: v }))
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ai-kb-notes">
                  Business FAQs, return policy &amp; delivery notes
                </Label>
                <Textarea
                  id="ai-kb-notes"
                  rows={4}
                  value={config.knowledgeNotes}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      knowledgeNotes: e.target.value,
                    }))
                  }
                  placeholder="e.g. Delivery takes 24–48 hours inside Dhaka (60 BDT), 3–5 days nationwide..."
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="channels">
          <Card className="shadow-none">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Radio className="size-4 text-muted-foreground" />
                Active Channels &amp; Human Handoff
              </CardTitle>
              <CardDescription>
                Choose which channels the assistant handles and when conversations
                should escalate to staff.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <Label>Response mode</Label>
                <Select
                  value={config.replyMode}
                  onValueChange={(v) =>
                    v &&
                    setConfig((prev) => ({
                      ...prev,
                      replyMode: v as AiAssistantConfig["replyMode"],
                    }))
                  }
                >
                  <SelectTrigger className="w-full sm:w-80">
                    <SelectValue>
                      {REPLY_MODE_LABELS[config.replyMode]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="shadow-none">
                    <SelectItem value="auto">Auto-reply 24/7</SelectItem>
                    <SelectItem value="business_hours">
                      Auto-reply during business hours
                    </SelectItem>
                    <SelectItem value="draft">
                      Suggest draft replies only
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2.5">
                <Label>Enabled channels</Label>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {CHANNEL_OPTIONS.map((ch) => (
                    <label
                      key={ch.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm"
                    >
                      <Checkbox
                        checked={config.activeChannels.includes(ch.id)}
                        onCheckedChange={() => toggleChannel(ch.id)}
                      />
                      <span>{ch.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ai-handoff">Human handoff rule</Label>
                <Textarea
                  id="ai-handoff"
                  rows={3}
                  value={config.handoffRule}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      handoffRule: e.target.value,
                    }))
                  }
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving && (
            <Loader2 data-icon="inline-start" className="animate-spin" />
          )}
          Save AI Assistant
        </Button>
      </div>
    </form>
  );
}
