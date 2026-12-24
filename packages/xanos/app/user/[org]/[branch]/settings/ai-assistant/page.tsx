import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  Bot,
  BotMessageSquare,
  Loader2,
  PhoneCall,
} from "lucide-react";
import { xv } from "xanv";
import { cn } from "cn";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { useUserBranchWorkspace } from "@/hooks";

export type AiAssistantConfig = {
  enabled: boolean;
  dockMode: "call" | "chat";
  voice: string;
  name: string;
  language: "auto" | "en" | "bn";
  tone: "professional" | "friendly" | "concise";
};

const VOICE_OPTIONS = [
  { id: "Aoede", label: "Aoede (Female)" },
  { id: "Kore", label: "Kore (Female)" },
  { id: "Leda", label: "Leda (Female)" },
  { id: "Zephyr", label: "Zephyr (Female)" },
  { id: "Puck", label: "Puck (Male)" },
  { id: "Charon", label: "Charon (Male)" },
  { id: "Fenrir", label: "Fenrir (Male)" },
  { id: "Orus", label: "Orus (Male)" },
] as const;

const LANGUAGE_LABELS: Record<AiAssistantConfig["language"], string> = {
  auto: "Auto-detect",
  bn: "Bengali",
  en: "English",
};

const TONE_LABELS: Record<AiAssistantConfig["tone"], string> = {
  professional: "Professional",
  friendly: "Friendly",
  concise: "Concise",
};

const assistantSchema = xv.object({
  name: xv.string().min(1),
});

function defaultConfig(orgName: string): AiAssistantConfig {
  return {
    enabled: true,
    dockMode: "chat",
    voice: "Aoede",
    name: `${orgName} Assistant`,
    language: "auto",
    tone: "professional",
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

  const orgId = workspace?.org.id ?? 0;
  const orgName = workspace?.org.name ?? "Xanifly";

  useEffect(() => {
    if (!orgId || IS_SSR) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `/api/ai/config?orgId=${encodeURIComponent(String(orgId))}`,
        );
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          config?: Partial<AiAssistantConfig>;
        };
        if (!cancelled && data.ok && data.config) {
          setConfig({
            ...defaultConfig(orgName),
            enabled: data.config.enabled ?? true,
            dockMode: data.config.dockMode === "call" ? "call" : "chat",
            voice: data.config.voice || "Aoede",
            name: data.config.name || `${orgName} Assistant`,
            language: data.config.language || "auto",
            tone: data.config.tone || "professional",
          });
          return;
        }
      } catch {
        // ignore network error and fall back to localStorage
      }
      try {
        const raw = window.localStorage.getItem(storageKey(orgId));
        if (!cancelled && raw) {
          const parsed = JSON.parse(raw) as Partial<AiAssistantConfig>;
          setConfig({
            ...defaultConfig(orgName),
            enabled: parsed.enabled ?? true,
            dockMode: parsed.dockMode === "call" ? "call" : "chat",
            voice: parsed.voice || "Aoede",
            name: parsed.name || `${orgName} Assistant`,
            language: parsed.language || "auto",
            tone: parsed.tone || "professional",
          });
        } else if (!cancelled) {
          setConfig(defaultConfig(orgName));
        }
      } catch {
        if (!cancelled) setConfig(defaultConfig(orgName));
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const parsed = assistantSchema.parse({
        name: config.name.trim(),
      })!;

      const next: AiAssistantConfig = {
        ...config,
        name: parsed.name,
      };

      const res = await fetch("/api/ai/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId: org.id, config: next }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not save AI assistant settings");
      }

      setConfig(next);

      if (!IS_SSR) {
        window.localStorage.setItem(storageKey(org.id), JSON.stringify(next));
        window.dispatchEvent(
          new CustomEvent("xanifly:ai-mode-changed", {
            detail: {
              orgId: org.id,
              enabled: next.enabled,
              dockMode: next.dockMode,
              voice: next.voice,
              name: next.name,
              language: next.language,
              tone: next.tone,
            },
          }),
        );
      }
      toast.add({
        title: "AI settings saved.",
        type: "success",
      });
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
    <form onSubmit={handleSave} className="flex flex-col gap-5">
      <SectionPageHeader
        title="AI Assistant"
        headingAs="h2"
        description={<>Manage AI mode, voice, and style for {org.name}.</>}
        actions={
          <Badge variant={config.enabled ? "default" : "secondary"}>
            {config.enabled ? "Active" : "Paused"}
          </Badge>
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="shadow-none">
        <CardContent className="flex flex-col gap-6 py-5">
          {/* Enable */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Bot className="size-5" />
              </div>
              <div className="flex flex-col gap-0.5">
                <Label htmlFor="ai-enable-toggle" className="text-sm font-semibold">
                  Enable AI
                </Label>
                <span className="text-xs text-muted-foreground">
                  Turn workspace AI on or off for {org.name}.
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
          </div>

          {/* Dock Mode */}
          <div className="flex flex-col gap-2">
            <Label className="text-xs font-medium text-muted-foreground">
              Mode
            </Label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({ ...prev, dockMode: "chat" }))
                }
                className={cn(
                  "flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-all",
                  config.dockMode === "chat"
                    ? "bg-primary/12 text-foreground ring-2 ring-primary/40"
                    : "bg-muted/50 text-muted-foreground hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg",
                    config.dockMode === "chat"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground/70",
                  )}
                >
                  <BotMessageSquare className="size-4" />
                </span>
                <span className="text-sm font-semibold">Chat</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({ ...prev, dockMode: "call" }))
                }
                className={cn(
                  "flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-all",
                  config.dockMode === "call"
                    ? "bg-primary/12 text-foreground ring-2 ring-primary/40"
                    : "bg-muted/50 text-muted-foreground hover:bg-muted",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-lg",
                    config.dockMode === "call"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground/70",
                  )}
                >
                  <PhoneCall className="size-4" />
                </span>
                <span className="text-sm font-semibold">Call</span>
              </button>
            </div>
          </div>

          {/* 2x2 Identity Grid */}
          <div className="grid gap-4 sm:grid-cols-2">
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
              <Label>Voice</Label>
              <Select
                value={config.voice}
                onValueChange={(v) =>
                  v && setConfig((prev) => ({ ...prev, voice: v }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {VOICE_OPTIONS.find((o) => o.id === config.voice)?.label ??
                      config.voice}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="shadow-none">
                  {VOICE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.id} value={opt.id}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                  <SelectItem value="auto">Auto-detect</SelectItem>
                  <SelectItem value="bn">Bengali</SelectItem>
                  <SelectItem value="en">English</SelectItem>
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
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="friendly">Friendly</SelectItem>
                  <SelectItem value="concise">Concise</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" disabled={saving} className="min-w-28">
              {saving ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
