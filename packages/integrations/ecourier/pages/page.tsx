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
import type { EcourierEnv } from "../client";

export default function EcourierIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<EcourierEnv>("production");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [userId, setUserId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:ecourier:connect", onOpen);
    return () => window.removeEventListener("xanos:ecourier:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !apiKey.trim() || !apiSecret.trim() || !userId.trim()) {
      toast.add({
        title: "API Key, API Secret, and User ID are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/ecourier/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          apiKey: apiKey.trim(),
          apiSecret: apiSecret.trim(),
          userId: userId.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        citiesCount?: number;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect eCourier.");
      }

      setApiKey("");
      setApiSecret("");
      setDrawerOpen(false);
      toast.add({
        title: `eCourier connected! Loaded ${data.citiesCount ?? 0} city entries.`,
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to connect eCourier.",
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
            About eCourier
          </h2>
          <p>
            Connect your <strong>eCourier</strong> merchant account to place
            delivery orders, look up cities and areas, track ECR parcels, and
            cancel shipments directly from Xanifly.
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
                Supports both <strong>Staging</strong> and{" "}
                <strong>Production</strong> API environments.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Live credential verification via{" "}
                <code className="text-foreground">POST /city-list</code>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Supports COD, MPOS, CCRD, and CPOS order placement &amp; ECR
                tracking.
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
              <span>Get your API credentials from eCourier</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Open your <strong>eCourier Backoffice → API / Integration</strong>{" "}
              settings and copy your <code className="text-foreground">API-KEY</code>,{" "}
              <code className="text-foreground">API-SECRET</code>, and{" "}
              <code className="text-foreground">USER-ID</code>.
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
              below), choose <strong>Staging</strong> or{" "}
              <strong>Production</strong>, enter your credentials, and click{" "}
              <strong>Verify &amp; Connect</strong>.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect eCourier
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                eCourier Staging base URL:{" "}
                <code>https://staging.ecourier.com.bd/api</code>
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
              <span className="text-foreground">POST /city-list</span>
              <span className="font-sans text-muted-foreground">
                Verify &amp; fetch cities
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /area-list</span>
              <span className="font-sans text-muted-foreground">
                List areas by city
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /order-place</span>
              <span className="font-sans text-muted-foreground">
                Create parcel order
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /track</span>
              <span className="font-sans text-muted-foreground">
                Track by ECR number
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /cancel-order</span>
              <span className="font-sans text-muted-foreground">
                Cancel shipment
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect eCourier</SheetTitle>
            <SheetDescription>
              Enter your eCourier API Key, API Secret, and User ID.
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
                onValueChange={(v) => setEnv((v as EcourierEnv) || "production")}
              >
                <SelectTrigger className="w-full text-xs">
                  <SelectValue>
                    {env === "staging" ? "Staging (Testing)" : "Production (Live)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="production">Production (Live)</SelectItem>
                  <SelectItem value="staging">Staging (Testing)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ec-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="ec-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="eCourier"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ec-user" className="text-xs text-foreground">
                User ID *
              </Label>
              <Input
                id="ec-user"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="e.g. M12345"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ec-key" className="text-xs text-foreground">
                API Key *
              </Label>
              <Input
                id="ec-key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your API-KEY"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ec-secret" className="text-xs text-foreground">
                API Secret *
              </Label>
              <Input
                id="ec-secret"
                type="password"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                placeholder="Paste your API-SECRET"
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
