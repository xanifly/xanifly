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
import type { SquareEnv } from "../client";

export default function SquareIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<SquareEnv>("production");
  const [accessToken, setAccessToken] = useState("");
  const [locationId, setLocationId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:square:connect", onOpen);
    return () => window.removeEventListener("xanos:square:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !accessToken.trim()) {
      toast.add({
        title: "Square Access Token is required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/square/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          accessToken: accessToken.trim(),
          locationId: locationId.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        locationsCount?: number;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Square.");
      }

      setAccessToken("");
      setDrawerOpen(false);
      toast.add({
        title: `Square connected! Found ${data.locationsCount ?? 0} location(s).`,
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to connect Square.",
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
            About Square
          </h2>
          <p>
            Connect your <strong>Square Developer</strong> account for unified
            in-person POS and online card payments in the US, UK, CA, and AU.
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
                Live verification via{" "}
                <code className="text-foreground">GET /v2/locations</code>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Supports both <strong>Sandbox</strong> and{" "}
                <strong>Production</strong> tokens.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Auto-detects default location ID if left blank.</span>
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
              <span>Copy your Access Token from Square</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Go to <strong>Square Developer Dashboard → Applications → Credentials</strong>{" "}
              and copy your Sandbox or Production{" "}
              <code className="text-foreground">Access Token</code>.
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
              below), choose your environment, and paste your Access Token.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Square
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Sandbox URL: <code>https://connect.squareupsandbox.com</code>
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
              <span className="text-foreground">GET /v2/locations</span>
              <span className="font-sans text-muted-foreground">
                Verify &amp; list locations
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /v2/payments</span>
              <span className="font-sans text-muted-foreground">
                Create card payment
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Square</SheetTitle>
            <SheetDescription>
              We will verify your Access Token live via Square Locations API.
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
                onValueChange={(v) => setEnv((v as SquareEnv) || "production")}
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
              <Label htmlFor="sq-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="sq-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Square"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sq-token" className="text-xs text-foreground">
                Access Token *
              </Label>
              <Input
                id="sq-token"
                type="password"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder="EAAA..."
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sq-loc" className="text-xs text-foreground">
                Location ID (optional)
              </Label>
              <Input
                id="sq-loc"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                placeholder="Auto-detected if left blank"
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
