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

export default function EasypostIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:easypost:connect", onOpen);
    return () => window.removeEventListener("xanos:easypost:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !apiKey.trim()) {
      toast.add({
        title: "EasyPost API Key is required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/easypost/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          apiKey: apiKey.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        mode?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect EasyPost.");
      }

      setApiKey("");
      setDrawerOpen(false);
      toast.add({
        title: `EasyPost (${data.mode === "test" ? "Test" : "Production"}) connected!`,
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to connect EasyPost.",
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
            About EasyPost (Multi-Carrier)
          </h2>
          <p>
            Connect your <strong>EasyPost</strong> API key for unified shipping
            rates, address verification, label purchasing, and tracking across
            100+ global carriers.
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
                Auto-detects <strong>Test</strong> (
                <code className="text-foreground">EZTK...</code>) vs{" "}
                <strong>Production</strong> (
                <code className="text-foreground">EZAK...</code>) keys.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Live key verification via{" "}
                <code className="text-foreground">GET /v2/addresses</code>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Multi-carrier shipments, label buying, and trackers.</span>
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
              <span>Copy your API Key from EasyPost</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Go to <strong>EasyPost Dashboard → Account Settings → API Keys</strong>{" "}
              and copy your Test (<code className="text-foreground">EZTK</code>)
              or Production (<code className="text-foreground">EZAK</code>) key.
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
              below), paste your API key, and click{" "}
              <strong>Verify &amp; Connect</strong>.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect EasyPost
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Test keys start with <code>EZTK</code> and never incur real
                shipping fees.
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Supported Endpoints (v2)
          </h3>
          <div className="divide-y rounded-xl border bg-card/30 font-mono text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">GET /v2/addresses</span>
              <span className="font-sans text-muted-foreground">
                Verify API key
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /v2/shipments</span>
              <span className="font-sans text-muted-foreground">
                Create shipment &amp; rates
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /v2/shipments/&#123;id&#125;/buy
              </span>
              <span className="font-sans text-muted-foreground">
                Buy shipping label
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /v2/trackers</span>
              <span className="font-sans text-muted-foreground">
                Track shipments
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect EasyPost</SheetTitle>
            <SheetDescription>
              Paste your Test or Production EasyPost API key to verify and
              connect.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="ep-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="ep-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="EasyPost (Multi-Carrier)"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ep-key" className="text-xs text-foreground">
                EasyPost API Key *
              </Label>
              <Input
                id="ep-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="EZTK... or EZAK..."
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
