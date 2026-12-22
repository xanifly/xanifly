import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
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

export default function SteadfastIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("Steadfast Courier");
  const [apiKey, setApiKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:steadfast:connect", onOpen);
    return () => window.removeEventListener("xanos:steadfast:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !apiKey.trim() || !secretKey.trim()) {
      toast.add({
        title: "Api-Key and Secret-Key are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/steadfast/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || "Steadfast Courier",
          apiKey: apiKey.trim(),
          secretKey: secretKey.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        balance?: number;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to verify Steadfast API keys.");
      }

      setApiKey("");
      setSecretKey("");
      setDrawerOpen(false);
      toast.add({
        title: `Steadfast connected! Current balance: ৳${Math.round(data.balance ?? 0).toLocaleString()}`,
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to connect Steadfast Courier.",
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
            About Steadfast Courier
          </h2>
          <p>
            Connect your <strong>Steadfast (Packzy)</strong> merchant account
            to book parcels directly from <strong>Orders</strong>, track live
            delivery statuses, and check your COD balance inside Xanifly.
          </p>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            What You&apos;ll Get
          </h3>
          <ul className="space-y-2">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                One-click parcel booking with automatic{" "}
                <strong>Consignment ID</strong> &amp;{" "}
                <strong>Tracking Code</strong> saving.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Live delivery status sync by Invoice, Consignment ID, or
                Tracking Code.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Real-time credential verification using your COD balance (no
                test parcel created).
              </span>
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h3 className="text-sm font-semibold text-foreground">
            Setup Guide
          </h3>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                1
              </span>
              <span>Log in to your Steadfast Merchant Panel</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Open <strong>portal.packzy.com</strong> (or{" "}
              <strong>steadfast.com.bd</strong>) and log in to your verified
              Merchant account.
            </p>
          </div>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                2
              </span>
              <span>Copy your Api-Key &amp; Secret-Key</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Navigate to <strong>Settings → API</strong> (or the{" "}
              <strong>API</strong> menu) and copy both your{" "}
              <code className="text-foreground">Api-Key</code> and{" "}
              <code className="text-foreground">Secret-Key</code>.
            </p>
          </div>

          <div className="rounded-xl border bg-card/40 p-4">
            <div className="flex items-center gap-2.5 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                3
              </span>
              <span>Connect inside Xanifly</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Click <strong>Get started</strong> at the top right (or the button
              below), paste both keys, and click{" "}
              <strong>Verify &amp; Connect</strong>. Xanifly checks your balance
              immediately to confirm the keys work.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Steadfast
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Steadfast does not offer a separate sandbox environment. Your
                API keys work only after your Merchant account is verified.
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Supported Endpoints (Packzy API V1)
          </h3>
          <div className="divide-y rounded-xl border bg-card/30 font-mono text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">POST /create_order</span>
              <span className="font-sans text-muted-foreground">
                Book a parcel
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /create_order/bulk-order
              </span>
              <span className="font-sans text-muted-foreground">
                Bulk parcel booking
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /status_by_invoice/&#123;invoice&#125;
              </span>
              <span className="font-sans text-muted-foreground">
                Track by order invoice
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                GET /status_by_cid/&#123;cid&#125;
              </span>
              <span className="font-sans text-muted-foreground">
                Track by consignment ID
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">GET /get_balance</span>
              <span className="font-sans text-muted-foreground">
                Check COD balance
              </span>
            </div>
          </div>
        </section>
      </article>

      {/* Connect Steadfast Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Steadfast Courier</SheetTitle>
            <SheetDescription>
              Paste your Api-Key and Secret-Key from Steadfast Merchant Panel →
              Settings → API.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="sf-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="sf-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Steadfast Courier"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sf-api-key" className="text-xs text-foreground">
                Api-Key *
              </Label>
              <Input
                id="sf-api-key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your Steadfast Api-Key"
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sf-secret-key" className="text-xs text-foreground">
                Secret-Key *
              </Label>
              <Input
                id="sf-secret-key"
                type="password"
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
                placeholder="Paste your Steadfast Secret-Key"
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
