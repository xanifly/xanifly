import { useEffect, useState } from "react";
import { CheckCircle2, Copy, Loader2, MessageSquare } from "lucide-react";
import { useSync } from "xansync";
import { Auth, OrganizationIntegrationModel, saveOrgIntegration } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Textarea,
  toast,
} from "xanos/ui";

const COLOR_PRESETS = [
  "#0084FF",
  "#6366f1",
  "#10b981",
  "#f43f5e",
  "#f59e0b",
  "#111827",
];

function generateWidgetId(): string {
  return `lc_${Math.random().toString(36).slice(2, 10)}`;
}

export default function LiveChatIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const user = Auth.data();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [widgetName, setWidgetName] = useState("Live Support");
  const [color, setColor] = useState("#0084FF");
  const [welcomeMessage, setWelcomeMessage] = useState(
    "Hi! How can we help you today?",
  );
  const [saving, setSaving] = useState(false);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";

  const connState = useSync(async () => {
    if (!orgId) return [] as any[];
    return OrganizationIntegrationModel.find({
      where: {
        organization: orgId,
        integration: "live_chat",
        status: "active",
      },
    });
  }, [orgId]);

  const widgets = connState.data ?? [];

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:live_chat:connect", onOpen);
    return () => window.removeEventListener("xanos:live_chat:connect", onOpen);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !widgetName.trim()) {
      toast.add({ title: "Widget name is required.", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const widgetId = generateWidgetId();
      await saveOrgIntegration(
        orgId,
        {
          integrationId: "live_chat",
          label: widgetName.trim(),
          identifier: widgetId,
          branchId: "all",
          config: {
            widgetId,
            name: widgetName.trim(),
            color,
            welcomeMessage:
              welcomeMessage.trim() || "Hi! How can we help you today?",
          },
        },
        user?.id,
      );
      setDrawerOpen(false);
      toast.add({ title: "Live Chat widget created!", type: "success" });
      await connState.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to create Live Chat widget.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestWidget = (widgetId: string) => {
    if (typeof window === "undefined") return;
    const existing = document.querySelector(
      `script[data-widget-id="${widgetId}"]`,
    );
    if (existing) {
      toast.add({
        title: "Widget loaded! Check the chat bubble at the bottom-right.",
        type: "info",
      });
      return;
    }
    const s = document.createElement("script");
    s.src = `${origin}/api/live-chat/widget.js`;
    s.setAttribute("data-widget-id", widgetId);
    s.async = true;
    document.body.appendChild(s);
    toast.add({
      title: "Test widget loaded at the bottom-right corner!",
      type: "success",
    });
  };

  return (
    <>
      <article className="space-y-8 text-sm leading-relaxed text-muted-foreground">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">
            Embeddable Website Live Chat
          </h2>
          <p>
            Add a sleek floating chat bubble to any website (WordPress, Shopify,
            Next.js, or plain HTML). Messages sent by visitors land directly in{" "}
            <strong>Xanifly Chat</strong> in real time.
          </p>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">How It Works</h3>
          <ul className="space-y-2">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                No external accounts, API tokens, or approvals required.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Paste <strong>one single script tag</strong> before{" "}
                <code>&lt;/body&gt;</code> on your website.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Replies from your agents (or AI) appear inside the visitor&apos;s
                chat popup automatically.
              </span>
            </li>
          </ul>
        </section>

        {/* Created Widgets + Embed Snippet */}
        {widgets.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">
              Your Embed Code
            </h3>
            {widgets.map((w: any) => {
              const snippet = `<script src="${origin}/api/live-chat/widget.js" data-widget-id="${w.identifier}" async></script>`;
              return (
                <div
                  key={w.id}
                  className="space-y-2.5 rounded-xl border bg-card/50 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-medium text-foreground">
                      <MessageSquare className="size-4 text-primary" />
                      <span>{w.label}</span>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => handleTestWidget(String(w.identifier))}
                    >
                      Preview Widget
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={snippet}
                      className="h-9 bg-background font-mono text-[11px] text-foreground"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-9 shrink-0"
                      title="Copy embed code"
                      onClick={() => {
                        void navigator.clipboard?.writeText(snippet);
                        toast.add({
                          title: "Embed code copied!",
                          type: "success",
                        });
                      }}
                    >
                      <Copy className="size-4" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Setup Steps</h3>
          <ol className="list-decimal space-y-1.5 pl-5 text-[13px]">
            <li>
              Click <strong>Get started</strong> at the top right (or the button
              below) to customize your widget name, brand color, and welcome
              message.
            </li>
            <li>Copy the generated one-line <code>&lt;script&gt;</code> tag.</li>
            <li>
              Paste it right before <code>&lt;/body&gt;</code> on your website.
            </li>
          </ol>
          <div>
            <Button
              type="button"
              size="sm"
              onClick={() => setDrawerOpen(true)}
            >
              Create Live Chat Widget
            </Button>
          </div>
        </section>
      </article>

      {/* Create Widget Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Create Live Chat Widget</SheetTitle>
            <SheetDescription>
              Customize how the floating chat bubble looks on your website.
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSave} className="flex flex-1 flex-col gap-4 p-5">
            <div className="space-y-1.5">
              <Label htmlFor="lc-name" className="text-xs text-foreground">
                Widget Name *
              </Label>
              <Input
                id="lc-name"
                value={widgetName}
                onChange={(e) => setWidgetName(e.target.value)}
                placeholder="e.g. MyShop Support"
                required
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-foreground">Brand Color</Label>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setColor(preset)}
                    style={{ backgroundColor: preset }}
                    className={`size-8 rounded-full transition-transform ${
                      color === preset
                        ? "scale-110 ring-2 ring-ring ring-offset-2"
                        : "opacity-85 hover:opacity-100"
                    }`}
                    aria-label={`Select color ${preset}`}
                  />
                ))}
                <Input
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-8 w-24 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lc-welcome" className="text-xs text-foreground">
                Welcome Message
              </Label>
              <Textarea
                id="lc-welcome"
                rows={3}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="Hi! How can we help you today?"
              />
            </div>

            <div className="mt-auto flex items-center justify-end gap-2 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDrawerOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="gap-2">
                {saving && <Loader2 className="size-4 animate-spin" />}
                Create Widget
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
