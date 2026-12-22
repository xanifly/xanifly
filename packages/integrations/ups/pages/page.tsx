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
import type { UpsEnv } from "../client";

export default function UpsIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<UpsEnv>("production");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:ups:connect", onOpen);
    return () => window.removeEventListener("xanos:ups:connect", onOpen);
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
      const res = await fetch("/api/integrations/ups/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim(),
          accountNumber: accountNumber.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect UPS.");
      }

      setClientId("");
      setClientSecret("");
      setDrawerOpen(false);
      toast.add({
        title: "UPS connected and OAuth verified!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to connect UPS.",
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
          <h2 className="text-base font-semibold text-foreground">About UPS</h2>
          <p>
            Connect your <strong>UPS Developer Portal</strong> OAuth2
            credentials to ship worldwide parcels, generate labels, and track
            deliveries across US, Europe, and APAC.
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
                Live OAuth2 verification for <strong>CIE Sandbox</strong> and{" "}
                <strong>Production</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Shipping API v2403 label creation.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Tracking API v1 status timeline.</span>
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
              <span>Create an app in the UPS Developer Portal</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Enable the <strong>Authorization (OAuth)</strong>,{" "}
              <strong>Shipping</strong>, and <strong>Tracking</strong>{" "}
              products, then copy your{" "}
              <code className="text-foreground">Client ID</code> and{" "}
              <code className="text-foreground">Client Secret</code>.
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
              below), choose your environment, and paste your UPS OAuth
              credentials.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect UPS
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                CIE Sandbox base URL: <code>https://wwwcie.ups.com</code>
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
              <span className="text-foreground">
                POST /security/v1/oauth/token
              </span>
              <span className="font-sans text-muted-foreground">
                Verify OAuth2 token
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /api/shipments/v2403/ship
              </span>
              <span className="font-sans text-muted-foreground">
                Create shipment &amp; label
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /api/track/v1/details/&#123;id&#125;
              </span>
              <span className="font-sans text-muted-foreground">
                Track shipment
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect UPS</SheetTitle>
            <SheetDescription>
              We will verify your credentials live via UPS OAuth2 before saving.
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
                onValueChange={(v) => setEnv((v as UpsEnv) || "production")}
              >
                <SelectTrigger className="w-full text-xs">
                  <SelectValue>
                    {env === "sandbox"
                      ? "CIE Sandbox (Testing)"
                      : "Production (Live)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="production">Production (Live)</SelectItem>
                  <SelectItem value="sandbox">CIE Sandbox (Testing)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ups-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="ups-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="UPS"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ups-account" className="text-xs text-foreground">
                Shipper Account Number (optional)
              </Label>
              <Input
                id="ups-account"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="6-character UPS account number"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ups-id" className="text-xs text-foreground">
                Client ID *
              </Label>
              <Input
                id="ups-id"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="Paste your Client ID"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ups-secret" className="text-xs text-foreground">
                Client Secret *
              </Label>
              <Input
                id="ups-secret"
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="Paste your Client Secret"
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
