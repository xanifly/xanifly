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
import type { BkashEnv } from "../client";

export default function BkashIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<BkashEnv>("production");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [appKey, setAppKey] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:bkash:connect", onOpen);
    return () => window.removeEventListener("xanos:bkash:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !orgId ||
      !username.trim() ||
      !password.trim() ||
      !appKey.trim() ||
      !appSecret.trim()
    ) {
      toast.add({
        title: "Username, Password, App Key, and App Secret are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/bkash/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          username: username.trim(),
          password: password.trim(),
          appKey: appKey.trim(),
          appSecret: appSecret.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect bKash Merchant.");
      }

      setPassword("");
      setAppSecret("");
      setDrawerOpen(false);
      toast.add({
        title: "bKash Merchant verified and connected!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to connect bKash Merchant.",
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
            About bKash Merchant
          </h2>
          <p>
            Connect your <strong>bKash Tokenized Checkout (v1.2.0-beta)</strong>{" "}
            merchant credentials to accept instant BDT payments on invoices,
            online orders, and payment links.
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
                Live credential verification via{" "}
                <code className="text-foreground">
                  /tokenized/checkout/token/grant
                </code>
                .
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Supports both <strong>Sandbox</strong> and{" "}
                <strong>Production</strong> environments.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Tokenized payment creation &amp; server-side execution.</span>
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
              <span>Get bKash Tokenized Checkout credentials</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              From your <strong>bKash PGW Merchant Portal</strong> (or onboarding
              email), copy your <code className="text-foreground">Username</code>,{" "}
              <code className="text-foreground">Password</code>,{" "}
              <code className="text-foreground">App Key</code>, and{" "}
              <code className="text-foreground">App Secret</code>.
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
              below), select your environment, and paste your credentials.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect bKash
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Sandbox URL:{" "}
                <code>https://tokenized.sandbox.bka.sh/v1.2.0-beta</code>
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
                POST /tokenized/checkout/token/grant
              </span>
              <span className="font-sans text-muted-foreground">
                Verify &amp; grant token
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /tokenized/checkout/create
              </span>
              <span className="font-sans text-muted-foreground">
                Create checkout URL
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /tokenized/checkout/execute
              </span>
              <span className="font-sans text-muted-foreground">
                Execute payment
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect bKash Merchant</SheetTitle>
            <SheetDescription>
              We will verify your credentials live via bKash Token Grant before
              saving.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-5"
          >
            <div className="space-y-1.5">
              <Label className="text-xs text-foreground">Environment</Label>
              <Select
                value={env}
                onValueChange={(v) => setEnv((v as BkashEnv) || "production")}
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
              <Label htmlFor="bk-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="bk-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="bKash Merchant"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-user" className="text-xs text-foreground">
                Username *
              </Label>
              <Input
                id="bk-user"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Merchant API username"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-pass" className="text-xs text-foreground">
                Password *
              </Label>
              <Input
                id="bk-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Merchant API password"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-key" className="text-xs text-foreground">
                App Key *
              </Label>
              <Input
                id="bk-key"
                value={appKey}
                onChange={(e) => setAppKey(e.target.value)}
                placeholder="Paste your App Key"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-secret" className="text-xs text-foreground">
                App Secret *
              </Label>
              <Input
                id="bk-secret"
                type="password"
                value={appSecret}
                onChange={(e) => setAppSecret(e.target.value)}
                placeholder="Paste your App Secret"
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
