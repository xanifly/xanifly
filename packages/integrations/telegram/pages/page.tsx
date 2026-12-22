import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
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
  toast,
} from "xanos/ui";

export default function TelegramIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);

  // Triggered by "Get started" button in config.ts
  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:telegram:connect", onOpen);
    return () => window.removeEventListener("xanos:telegram:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !token.trim()) {
      toast.add({ title: "Bot Token is required.", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/telegram/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          token: token.trim(),
          label: label.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        bot?: { username?: string; name?: string };
        webhookSet?: boolean;
        webhookWarning?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Telegram Bot.");
      }

      setLabel("");
      setToken("");
      setDrawerOpen(false);
      if (data.webhookWarning) {
        toast.add({
          title: `Connected @${data.bot?.username ?? "bot"}, note: ${data.webhookWarning}`,
          type: "info",
        });
      } else {
        toast.add({
          title: `@${data.bot?.username ?? "Telegram bot"} connected & webhook active!`,
          type: "success",
        });
      }
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to connect Telegram Bot.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <article className="space-y-8 text-sm leading-relaxed text-muted-foreground">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">
            Connect Telegram Bot
          </h2>
          <p>
            Connect your Telegram Bot in under 60 seconds to receive and reply
            to text, photos, voice notes, videos, GIFs, stickers, documents, and
            locations directly inside <strong>Xanifly Chat</strong>.
          </p>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Why Telegram is Instant
          </h3>
          <ul className="space-y-2">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                No Meta Business Verification or App Review required.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Bot tokens do <strong>not</strong> expire automatically.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Xanifly registers your webhook automatically when you connect.
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h3 className="text-sm font-semibold text-foreground">
            Setup Steps (2 Minutes)
          </h3>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                1
              </span>
              <span>Create a Bot with @BotFather</span>
            </div>
            <ol className="mt-2.5 list-decimal space-y-1 pl-9 text-[13px]">
              <li>
                Open Telegram and search for <strong>@BotFather</strong> (blue
                verified checkmark).
              </li>
              <li>
                Send <code>/newbot</code>, choose a display name and a username
                ending in <code>bot</code>.
              </li>
              <li>
                Copy the <strong>HTTP API Token</strong> (looks like{" "}
                <code>123456789:AAH...</code>).
              </li>
            </ol>
          </div>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                2
              </span>
              <span>Paste the Token inside Xanifly</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Click <strong>Get started</strong> at the top right (or the button
              below), paste your Bot Token, and click{" "}
              <strong>Connect Bot</strong>. Xanifly will verify the token, fetch
              your bot name/username, and register the webhook automatically.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Telegram Bot
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>
                For automatic webhook registration, open this page over{" "}
                <strong>HTTPS</strong> (e.g.{" "}
                <code>https://dev.xanifly.com</code>).
              </span>
            </div>
          </div>
        </section>
      </article>

      {/* Connect Telegram Bot Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Telegram Bot</SheetTitle>
            <SheetDescription>
              Paste the HTTP API token from @BotFather. Xanifly verifies it and
              sets up your webhook automatically.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="tg-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="tg-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Leave blank to use bot name"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tg-token" className="text-xs text-foreground">
                Bot HTTP API Token *
              </Label>
              <Input
                id="tg-token"
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="123456789:AAH..."
                className="font-mono text-xs"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Get this from @BotFather → /newbot or /token.
              </p>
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
                Connect Bot
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
