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
import type { PathaoEnv } from "../client";

export default function PathaoIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<PathaoEnv>("production");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:pathao:connect", onOpen);
    return () => window.removeEventListener("xanos:pathao:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !clientId.trim() || !clientSecret.trim() || !username.trim() || !password) {
      toast.add({
        title: "All Pathao credentials are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/pathao/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim(),
          username: username.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        storesCount?: number;
        defaultStore?: { name?: string } | null;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Pathao Courier.");
      }

      setClientId("");
      setClientSecret("");
      setUsername("");
      setPassword("");
      setDrawerOpen(false);
      toast.add({
        title: `Pathao connected! Found ${data.storesCount ?? 0} store(s).`,
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to connect Pathao Courier.",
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
            About Pathao Courier
          </h2>
          <p>
            Connect your <strong>Pathao Merchant (Hermes API)</strong> account
            to dispatch parcels nationwide, automatically fetch pickup stores,
            cities/zones/areas, and track delivery status inside Xanifly.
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
                Supports both <strong>Sandbox</strong> (for testing) and{" "}
                <strong>Production</strong> environments.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Live token authentication &amp; automatic pickup store discovery
                on connect.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                City / Zone / Area lookup, parcel booking &amp; tracking info.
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
              <span>Get your Developer Credentials from Pathao</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Open <strong>merchant.pathao.com → Developer API</strong> and copy
              your <code className="text-foreground">Client ID</code>,{" "}
              <code className="text-foreground">Client Secret</code>, and use
              your Merchant login email &amp; password.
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
              <strong>Production</strong>, paste your credentials, and click{" "}
              <strong>Verify &amp; Connect</strong>.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Pathao
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Pathao Sandbox base URL:{" "}
                <code>https://courier-api-sandbox.pathao.com</code>
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Supported Endpoints (Hermes API V1)
          </h3>
          <div className="divide-y rounded-xl border bg-card/30 font-mono text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /aladdin/api/v1/issue-token
              </span>
              <span className="font-sans text-muted-foreground">
                Authenticate
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /aladdin/api/v1/stores
              </span>
              <span className="font-sans text-muted-foreground">
                List pickup stores
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /aladdin/api/v1/city-list
              </span>
              <span className="font-sans text-muted-foreground">
                Cities / Zones / Areas
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /aladdin/api/v1/orders
              </span>
              <span className="font-sans text-muted-foreground">
                Create parcel
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /aladdin/api/v1/orders/&#123;id&#125;/info
              </span>
              <span className="font-sans text-muted-foreground">
                Track parcel status
              </span>
            </div>
          </div>
        </section>
      </article>

      {/* Connect Pathao Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Pathao Courier</SheetTitle>
            <SheetDescription>
              Choose Sandbox or Production and enter your Pathao Merchant API
              credentials.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-3.5 p-5"
          >
            <div className="space-y-1.5">
              <Label className="text-xs text-foreground">Environment</Label>
              <Select
                value={env}
                onValueChange={(v) =>
                  setEnv((v as PathaoEnv) || "production")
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
              <Label htmlFor="pt-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="pt-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Pathao Courier"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-cid" className="text-xs text-foreground">
                Client ID *
              </Label>
              <Input
                id="pt-cid"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="Pathao Client ID"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-secret" className="text-xs text-foreground">
                Client Secret *
              </Label>
              <Input
                id="pt-secret"
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder="Pathao Client Secret"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-user" className="text-xs text-foreground">
                Merchant Email / Username *
              </Label>
              <Input
                id="pt-user"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="merchant@example.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pt-pass" className="text-xs text-foreground">
                Merchant Password *
              </Label>
              <Input
                id="pt-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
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
