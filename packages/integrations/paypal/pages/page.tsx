import { useEffect, useState } from "react";
import { CheckCircle2, Info, Loader2 } from "lucide-react";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  toast,
} from "xanos/ui";
import type { PaypalEnv } from "../client";

export default function PaypalIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<PaypalEnv>("production");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:paypal:connect", onOpen);
    return () => window.removeEventListener("xanos:paypal:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !clientId.trim() || !clientSecret.trim()) {
      toast.add({
        title: "Client ID and Client Secret are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/paypal/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect PayPal.");
      }

      setClientSecret("");
      setDrawerOpen(false);
      toast.add({
        title: "PayPal Checkout verified and connected!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to connect PayPal.",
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
            About PayPal Checkout
          </h2>
          <p>
            Connect your <strong>PayPal REST API</strong> app so international
            customers can pay with PayPal balances, cards, and Pay Later.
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
                Live OAuth2 verification for <strong>Sandbox</strong> and{" "}
                <strong>Live</strong> apps.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Orders API v2 creation &amp; server-side capture.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Multi-currency checkout support.</span>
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
              <span>Create a REST API app in PayPal Developer</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Open <strong>PayPal Developer Dashboard → Apps &amp; Credentials</strong>,
              select Sandbox or Live, create an app, and copy your{" "}
              <code className="text-foreground">Client ID</code> and{" "}
              <code className="text-foreground">Secret</code>.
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
              below), pick your environment, and paste your Client ID &amp;
              Secret.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect PayPal
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Sandbox base URL: <code>https://api-m.sandbox.paypal.com</code>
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
              <span className="text-foreground">POST /v1/oauth2/token</span>
              <span className="font-sans text-muted-foreground">
                Verify OAuth2 token
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /v2/checkout/orders</span>
              <span className="font-sans text-muted-foreground">
                Create PayPal order
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /v2/checkout/orders/&#123;id&#125;/capture
              </span>
              <span className="font-sans text-muted-foreground">
                Capture payment
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect PayPal Checkout</SheetTitle>
            <SheetDescription>
              We will verify your credentials live via PayPal OAuth2 before
              saving.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label className="text-xs text-foreground">Environment</Label>
              <Select
                value={env}
                onValueChange={(v) => setEnv((v as PaypalEnv) || "production")}
              >
                <SelectTrigger className="w-full text-xs">
                  <SelectValue>
                    {env === "sandbox" ? "Sandbox (Testing)" : "Production (Live)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="production">Production (Live)</SelectItem>
                  <SelectItem value="sandbox">Sandbox (Testing)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pp-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="pp-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="PayPal Checkout"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pp-id" className="text-xs text-foreground">
                Client ID *
              </Label>
              <Input
                id="pp-id"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="Paste your PayPal Client ID"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pp-secret" className="text-xs text-foreground">
                Client Secret *
              </Label>
              <Input
                id="pp-secret"
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="Paste your PayPal Secret"
                className="font-mono text-xs"
                required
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
