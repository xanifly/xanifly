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
import type { PaperflyEnv } from "../client";

export default function PaperflyIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<PaperflyEnv>("production");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [paperflyKey, setPaperflyKey] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:paperfly:connect", onOpen);
    return () => window.removeEventListener("xanos:paperfly:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !username.trim() || !password.trim() || !paperflyKey.trim()) {
      toast.add({
        title: "Username, Password, and PaperflyKey are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/paperfly/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          username: username.trim(),
          password: password.trim(),
          paperflyKey: paperflyKey.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Paperfly.");
      }

      setPassword("");
      setPaperflyKey("");
      setDrawerOpen(false);
      toast.add({
        title: "Paperfly connected successfully!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to connect Paperfly.",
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
            About Paperfly
          </h2>
          <p>
            Connect your <strong>Paperfly</strong> merchant API account to
            create doorstep cash-on-delivery orders, track shipments, and cancel
            parcels directly from Xanifly.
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
              <span>
                Automated Basic Auth + <code className="text-foreground">paperflykey</code>{" "}
                header handling.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Regular &amp; express order creation, order tracking, and
                cancellation.
              </span>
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
              <span>Request API credentials from Paperfly</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              From your <strong>Paperfly Merchant Panel</strong> (or account
              manager), collect your API{" "}
              <code className="text-foreground">Username</code>,{" "}
              <code className="text-foreground">Password</code>, and{" "}
              <code className="text-foreground">paperflykey</code>.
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
              below), choose <strong>Sandbox</strong> or{" "}
              <strong>Production</strong>, enter your credentials, and click{" "}
              <strong>Save &amp; Connect</strong>.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Paperfly
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Paperfly Sandbox base URL:{" "}
                <code>https://sandbox.paperfly-bd.com</code>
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
                POST /merchant/api/service/new_order.php
              </span>
              <span className="font-sans text-muted-foreground">
                Create parcel order
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /API-Order-Tracking</span>
              <span className="font-sans text-muted-foreground">
                Track order status
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /api/v1/cancel-order/
              </span>
              <span className="font-sans text-muted-foreground">
                Cancel order
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Paperfly</SheetTitle>
            <SheetDescription>
              Enter your Paperfly merchant API credentials to link your account.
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
                onValueChange={(v) => setEnv((v as PaperflyEnv) || "production")}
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
              <Label htmlFor="pf-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="pf-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Paperfly"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pf-user" className="text-xs text-foreground">
                API Username *
              </Label>
              <Input
                id="pf-user"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Merchant API username"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pf-pass" className="text-xs text-foreground">
                API Password *
              </Label>
              <Input
                id="pf-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Merchant API password"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pf-key" className="text-xs text-foreground">
                Paperfly Key *
              </Label>
              <Input
                id="pf-key"
                value={paperflyKey}
                onChange={(e) => setPaperflyKey(e.target.value)}
                placeholder="Paste your paperflykey header value"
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
