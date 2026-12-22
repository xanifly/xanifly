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
import type { DhlEnv } from "../client";

export default function DhlIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<DhlEnv>("production");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:dhl:connect", onOpen);
    return () => window.removeEventListener("xanos:dhl:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !apiKey.trim() || !apiSecret.trim()) {
      toast.add({
        title: "API Key and API Secret are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/dhl/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          apiKey: apiKey.trim(),
          apiSecret: apiSecret.trim(),
          accountNumber: accountNumber.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect DHL Express.");
      }

      setApiKey("");
      setApiSecret("");
      setDrawerOpen(false);
      toast.add({
        title: "DHL Express connected successfully!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to connect DHL Express.",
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
            About DHL Express
          </h2>
          <p>
            Connect your <strong>MyDHL API</strong> account for international
            rate quotes, air waybill creation, commercial invoices, and live
            cross-border tracking.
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
                Supports both <strong>Test (Sandbox)</strong> and{" "}
                <strong>Production</strong> MyDHL API environments.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Real-time rate estimates &amp; shipment label booking.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>End-to-end international tracking events.</span>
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
              <span>Create a MyDHL API app</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Sign in to the <strong>DHL Express Developer Portal</strong>,
              enable <strong>MyDHL API</strong>, and copy your{" "}
              <code className="text-foreground">API Key</code> and{" "}
              <code className="text-foreground">API Secret</code>.
            </p>
          </div>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                2
              </span>
              <span>Connect inside Xanifly</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Click <strong>Get started</strong> at the top right (or the button
              below) and enter your DHL API credentials and optional shipper
              account number.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect DHL Express
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Test base URL:{" "}
                <code>https://express.api.dhl.com/mydhlapi/test</code>
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Supported Endpoints (MyDHL API)
          </h3>
          <div className="divide-y rounded-xl border bg-card/30 font-mono text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">GET /rates</span>
              <span className="font-sans text-muted-foreground">
                Fetch shipping rates
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /shipments</span>
              <span className="font-sans text-muted-foreground">
                Create shipment &amp; AWB
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /shipments/&#123;tracking&#125;/tracking
              </span>
              <span className="font-sans text-muted-foreground">
                Track shipment events
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect DHL Express</SheetTitle>
            <SheetDescription>
              Enter your MyDHL API credentials to connect international express
              shipping.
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
                onValueChange={(v) => setEnv((v as DhlEnv) || "production")}
              >
                <SelectTrigger className="w-full text-xs">
                  <SelectValue>
                    {env === "sandbox" ? "Test (Sandbox)" : "Production (Live)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="production">Production (Live)</SelectItem>
                  <SelectItem value="sandbox">Test (Sandbox)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dhl-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="dhl-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="DHL Express"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dhl-account" className="text-xs text-foreground">
                Shipper Account Number (optional)
              </Label>
              <Input
                id="dhl-account"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="e.g. 123456789"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dhl-key" className="text-xs text-foreground">
                API Key *
              </Label>
              <Input
                id="dhl-key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your MyDHL API Key"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dhl-secret" className="text-xs text-foreground">
                API Secret *
              </Label>
              <Input
                id="dhl-secret"
                type="password"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                placeholder="Paste your MyDHL API Secret"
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
                Save &amp; Connect
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
