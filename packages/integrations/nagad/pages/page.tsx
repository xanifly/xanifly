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
  Textarea,
  toast,
} from "xanos/ui";
import type { NagadEnv } from "../client";

export default function NagadIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<NagadEnv>("production");
  const [merchantId, setMerchantId] = useState("");
  const [merchantNumber, setMerchantNumber] = useState("");
  const [publicKey, setPublicKey] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:nagad:connect", onOpen);
    return () => window.removeEventListener("xanos:nagad:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !orgId ||
      !merchantId.trim() ||
      !publicKey.trim() ||
      !privateKey.trim()
    ) {
      toast.add({
        title:
          "Merchant ID, PG Public Key, and Merchant Private Key are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/nagad/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          merchantId: merchantId.trim(),
          merchantNumber: merchantNumber.trim() || undefined,
          publicKey: publicKey.trim(),
          privateKey: privateKey.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Nagad Merchant.");
      }

      setPrivateKey("");
      setDrawerOpen(false);
      toast.add({
        title: "Nagad Merchant connected successfully!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to connect Nagad Merchant.",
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
            About Nagad Merchant
          </h2>
          <p>
            Connect your <strong>Nagad PGW</strong> merchant account to accept
            instant mobile wallet payments across POS, invoices, and online
            storefronts.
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
                <strong>Production</strong> Nagad PGW endpoints.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Encrypted storage for RSA Public &amp; Private keys.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Server-side payment reference verification.</span>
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
              <span>Gather your Nagad PGW keys</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              From your <strong>Nagad Merchant Integration Kit</strong>, copy
              your <code className="text-foreground">Merchant ID</code>,{" "}
              <code className="text-foreground">PG Public Key</code>, and{" "}
              <code className="text-foreground">Merchant Private Key</code>.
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
              below), choose your environment, and save your merchant keys.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Nagad
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Production base URL: <code>https://api.mynagad.com/api/dfs</code>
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
                GET /verify/payment/&#123;paymentRefId&#125;
              </span>
              <span className="font-sans text-muted-foreground">
                Verify payment status
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Nagad Merchant</SheetTitle>
            <SheetDescription>
              Enter your Nagad PGW merchant ID and RSA key pair.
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
                onValueChange={(v) => setEnv((v as NagadEnv) || "production")}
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
              <Label htmlFor="ng-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="ng-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Nagad Merchant"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ng-id" className="text-xs text-foreground">
                  Merchant ID *
                </Label>
                <Input
                  id="ng-id"
                  value={merchantId}
                  onChange={(e) => setMerchantId(e.target.value)}
                  placeholder="6830020071..."
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ng-num" className="text-xs text-foreground">
                  Merchant Number
                </Label>
                <Input
                  id="ng-num"
                  value={merchantNumber}
                  onChange={(e) => setMerchantNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ng-pub" className="text-xs text-foreground">
                PG Public Key *
              </Label>
              <Textarea
                id="ng-pub"
                rows={3}
                value={publicKey}
                onChange={(e) => setPublicKey(e.target.value)}
                placeholder="MIIBIjANBgkq..."
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ng-priv" className="text-xs text-foreground">
                Merchant Private Key *
              </Label>
              <Textarea
                id="ng-priv"
                rows={3}
                value={privateKey}
                onChange={(e) => setPrivateKey(e.target.value)}
                placeholder="MIIEvQIBADAN..."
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
