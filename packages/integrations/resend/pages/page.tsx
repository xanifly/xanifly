import { useEffect, useState } from "react";
import { CheckCircle2, Info, Loader2, Send } from "lucide-react";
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

export default function ResendIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [fromName, setFromName] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [saving, setSaving] = useState(false);

  const [testTo, setTestTo] = useState("");
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:resend:connect", onOpen);
    return () => window.removeEventListener("xanos:resend:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !apiKey.trim() || !fromEmail.trim()) {
      toast.add({
        title: "Resend API Key and From Email are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/resend/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          apiKey: apiKey.trim(),
          fromEmail: fromEmail.trim(),
          fromName: fromName.trim() || undefined,
          replyTo: replyTo.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        domainsCount?: number;
        restricted?: boolean;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Resend.");
      }

      setApiKey("");
      setDrawerOpen(false);
      toast.add({
        title: data.restricted
          ? "Resend connected (sending-only key)!"
          : `Resend verified! Found ${data.domainsCount ?? 0} domain(s).`,
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to connect Resend.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !testTo.trim()) {
      toast.add({
        title: "Enter a recipient email address.",
        type: "error",
      });
      return;
    }

    setTesting(true);
    try {
      const res = await fetch("/api/integrations/resend/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, to: testTo.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        id?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to send test email.");
      }
      toast.add({
        title: `Test email sent to ${testTo.trim()}!`,
        type: "success",
      });
      setTestTo("");
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to send test email.",
        type: "error",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <>
      <article className="space-y-8 text-sm leading-relaxed text-muted-foreground">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">
            About Resend
          </h2>
          <p>
            Connect your <strong>Resend</strong> API key to send fast,
            reliable transactional emails — order confirmations, invoices,
            receipts, and customer alerts — directly from Xanifly.
          </p>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Key Capabilities
          </h3>
          <ul className="space-y-2">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Live API key verification via{" "}
                <code className="text-foreground">GET /domains</code> (also
                supports sending-only keys).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Custom sender name, verified `From` address, and optional
                `Reply-To`.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Built-in test email sender to verify delivery immediately.</span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h3 className="text-sm font-semibold text-foreground">Setup Guide</h3>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                1
              </span>
              <span>Create an API Key in Resend</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Go to <strong>Resend Dashboard → API Keys → Create API Key</strong>{" "}
              and copy your key (starts with{" "}
              <code className="text-foreground">re_</code>). Add &amp; verify
              your domain under <strong>Domains</strong>.
            </p>
          </div>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                2
              </span>
              <span>Verify &amp; connect inside Xanifly</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Click <strong>Get started</strong> at the top right (or the button
              below), paste your API key and sender email, and save.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Resend
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                For quick testing without a custom domain, Resend allows{" "}
                <code>onboarding@resend.dev</code>.
              </span>
            </div>
          </div>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                3
              </span>
              <span>Send a test email (after connecting)</span>
            </div>
            <form
              onSubmit={handleSendTest}
              className="mt-3 flex flex-col gap-2 pl-8 sm:flex-row"
            >
              <Input
                type="email"
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
                placeholder="you@example.com"
                className="sm:max-w-xs"
              />
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={testing}
                className="gap-2"
              >
                {testing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Send className="size-3.5" />
                )}
                Send Test Email
              </Button>
            </form>
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Supported Endpoints
          </h3>
          <div className="divide-y rounded-xl border bg-card/30 font-mono text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">GET /domains</span>
              <span className="font-sans text-muted-foreground">
                Verify key &amp; list domains
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /emails</span>
              <span className="font-sans text-muted-foreground">
                Send transactional email
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Resend</SheetTitle>
            <SheetDescription>
              We will verify your Resend API key live before saving.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="rs-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="rs-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Resend"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rs-key" className="text-xs text-foreground">
                API Key *
              </Label>
              <Input
                id="rs-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="re_..."
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rs-from-name" className="text-xs text-foreground">
                Sender Name (optional)
              </Label>
              <Input
                id="rs-from-name"
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                placeholder="My Store Support"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rs-from" className="text-xs text-foreground">
                From Email *
              </Label>
              <Input
                id="rs-from"
                type="email"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                placeholder="support@yourdomain.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rs-reply" className="text-xs text-foreground">
                Reply-To Email (optional)
              </Label>
              <Input
                id="rs-reply"
                type="email"
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                placeholder="hello@yourdomain.com"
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
                Verify &amp; Connect
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
