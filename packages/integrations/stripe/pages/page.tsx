import { useEffect, useState } from "react";
import { CheckCircle2, Info, Loader2 } from "lucide-react";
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

export default function StripeIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [publishableKey, setPublishableKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:stripe:connect", onOpen);
    return () => window.removeEventListener("xanos:stripe:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !secretKey.trim()) {
      toast.add({
        title: "Stripe Secret Key is required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/stripe/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          secretKey: secretKey.trim(),
          publishableKey: publishableKey.trim() || undefined,
          webhookSecret: webhookSecret.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        mode?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Stripe.");
      }

      setSecretKey("");
      setWebhookSecret("");
      setDrawerOpen(false);
      toast.add({
        title: `Stripe (${data.mode === "live" ? "Live" : "Test"}) verified and connected!`,
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to connect Stripe.",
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
            About Stripe
          </h2>
          <p>
            Accept global credit/debit cards, Apple Pay, Google Pay, and
            multi-currency Checkout Sessions with your <strong>Stripe</strong>{" "}
            API keys.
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
                Live key verification via{" "}
                <code className="text-foreground">GET /v1/balance</code> and
                automatic <strong>Test / Live</strong> detection.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Stripe Checkout Session creation for invoices &amp; orders.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Optional Publishable Key &amp; Webhook Signing Secret.</span>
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
              <span>Copy your API keys from Stripe</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Go to <strong>Stripe Dashboard → Developers → API keys</strong>{" "}
              and copy your <code className="text-foreground">Secret key</code>{" "}
              (<code className="text-foreground">sk_test_...</code> or{" "}
              <code className="text-foreground">sk_live_...</code>).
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
              below), paste your Secret Key, and click{" "}
              <strong>Verify &amp; Connect</strong>.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Stripe
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Test mode keys start with <code>sk_test_</code> and{" "}
                <code>pk_test_</code>.
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Supported Endpoints
          </h3>
          <div className="divide-y rounded-xl border bg-card/30 font-mono text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">GET /v1/balance</span>
              <span className="font-sans text-muted-foreground">
                Verify key &amp; mode
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /v1/checkout/sessions</span>
              <span className="font-sans text-muted-foreground">
                Create checkout URL
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /v1/payment_intents/&#123;id&#125;
              </span>
              <span className="font-sans text-muted-foreground">
                Check payment status
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Stripe</SheetTitle>
            <SheetDescription>
              We will verify your Secret Key live with Stripe before saving.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="st-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="st-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Stripe"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="st-secret" className="text-xs text-foreground">
                Secret Key *
              </Label>
              <Input
                id="st-secret"
                type="password"
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
                placeholder="sk_live_... or sk_test_..."
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="st-pub" className="text-xs text-foreground">
                Publishable Key (optional)
              </Label>
              <Input
                id="st-pub"
                value={publishableKey}
                onChange={(e) => setPublishableKey(e.target.value)}
                placeholder="pk_live_... or pk_test_..."
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="st-wh" className="text-xs text-foreground">
                Webhook Secret (optional)
              </Label>
              <Input
                id="st-wh"
                type="password"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="whsec_..."
                className="font-mono text-xs"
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
