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
import type { SslcommerzEnv } from "../client";

export default function SslcommerzIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<SslcommerzEnv>("production");
  const [storeId, setStoreId] = useState("");
  const [storePassword, setStorePassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:sslcommerz:connect", onOpen);
    return () => window.removeEventListener("xanos:sslcommerz:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !storeId.trim() || !storePassword.trim()) {
      toast.add({
        title: "Store ID and Store Password are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/sslcommerz/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          storeId: storeId.trim(),
          storePassword: storePassword.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect SSLCommerz.");
      }

      setStorePassword("");
      setDrawerOpen(false);
      toast.add({
        title: "SSLCommerz connected successfully!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to connect SSLCommerz.",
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
            About SSLCommerz
          </h2>
          <p>
            Accept Visa, Mastercard, AMEX, bKash, Nagad, Rocket, and local
            internet banking through a single <strong>SSLCommerz v4</strong>{" "}
            gateway.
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
                Supports both <strong>Sandbox</strong> and{" "}
                <strong>Production</strong> environments.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Hosted checkout session initialization (v4 API).</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Server-side order validation via `val_id`.</span>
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
              <span>Copy your Store ID &amp; Store Password</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Open your <strong>SSLCommerz Merchant Panel → API Credentials</strong>{" "}
              (or Sandbox registration email) and copy your{" "}
              <code className="text-foreground">Store ID</code> and{" "}
              <code className="text-foreground">Store Password</code>.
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
              below), choose Sandbox or Production, and enter your Store
              credentials.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect SSLCommerz
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Sandbox URL: <code>https://sandbox.sslcommerz.com</code>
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
                POST /gwprocess/v4/api.php
              </span>
              <span className="font-sans text-muted-foreground">
                Initialize payment session
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /validator/api/validationserverAPI.php
              </span>
              <span className="font-sans text-muted-foreground">
                Validate transaction
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect SSLCommerz</SheetTitle>
            <SheetDescription>
              Enter your SSLCommerz Store ID and Store Password.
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
                onValueChange={(v) =>
                  setEnv((v as SslcommerzEnv) || "production")
                }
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
              <Label htmlFor="ssl-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="ssl-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="SSLCommerz"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssl-id" className="text-xs text-foreground">
                Store ID *
              </Label>
              <Input
                id="ssl-id"
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                placeholder="yourstorelive"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ssl-pass" className="text-xs text-foreground">
                Store Password *
              </Label>
              <Input
                id="ssl-pass"
                type="password"
                value={storePassword}
                onChange={(e) => setStorePassword(e.target.value)}
                placeholder="Paste your Store Password"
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
