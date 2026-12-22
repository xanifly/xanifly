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
import type { AramexEnv } from "../client";

export default function AramexIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [env, setEnv] = useState<AramexEnv>("production");
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountPin, setAccountPin] = useState("");
  const [accountEntity, setAccountEntity] = useState("");
  const [accountCountryCode, setAccountCountryCode] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:aramex:connect", onOpen);
    return () => window.removeEventListener("xanos:aramex:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !orgId ||
      !userName.trim() ||
      !password.trim() ||
      !accountNumber.trim() ||
      !accountPin.trim() ||
      !accountEntity.trim() ||
      !accountCountryCode.trim()
    ) {
      toast.add({
        title: "All Aramex credential fields are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/aramex/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          env,
          userName: userName.trim(),
          password: password.trim(),
          accountNumber: accountNumber.trim(),
          accountPin: accountPin.trim(),
          accountEntity: accountEntity.trim(),
          accountCountryCode: accountCountryCode.trim().toUpperCase(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Aramex.");
      }

      setPassword("");
      setAccountPin("");
      setDrawerOpen(false);
      toast.add({
        title: "Aramex connected successfully!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to connect Aramex.",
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
            About Aramex
          </h2>
          <p>
            Connect your <strong>Aramex Shipping API V2</strong> account for
            cross-border deliveries across the Middle East, South Asia, Africa,
            and Europe.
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
                Supports both <strong>Developer Sandbox</strong> and{" "}
                <strong>Production</strong> endpoints.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>JSON Shipping API V2 shipment creation &amp; labels.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Real-time multi-shipment tracking updates.</span>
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
              <span>Gather your Aramex ClientInfo credentials</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              From your Aramex account manager or portal, collect{" "}
              <code className="text-foreground">UserName</code>,{" "}
              <code className="text-foreground">Password</code>,{" "}
              <code className="text-foreground">AccountNumber</code>,{" "}
              <code className="text-foreground">AccountPin</code>,{" "}
              <code className="text-foreground">AccountEntity</code>, and{" "}
              <code className="text-foreground">AccountCountryCode</code>.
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
              below) and enter your Aramex API credentials.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect Aramex
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Sandbox base URL:{" "}
                <code>https://ws.dev.aramex.net/ShippingAPI.V2</code>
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
                POST /Shipping/Service_1_0.svc/json/CreateShipments
              </span>
              <span className="font-sans text-muted-foreground">
                Create shipments
              </span>
            </div>
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-foreground">
                POST /Tracking/Service_1_0.svc/json/TrackShipments
              </span>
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
            <SheetTitle>Connect Aramex</SheetTitle>
            <SheetDescription>
              Enter your Aramex Shipping API V2 ClientInfo credentials.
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
                onValueChange={(v) => setEnv((v as AramexEnv) || "production")}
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
              <Label htmlFor="ax-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="ax-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Aramex"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ax-user" className="text-xs text-foreground">
                Username (Email) *
              </Label>
              <Input
                id="ax-user"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="api@company.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ax-pass" className="text-xs text-foreground">
                Password *
              </Label>
              <Input
                id="ax-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="API password"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ax-acc" className="text-xs text-foreground">
                  Account Number *
                </Label>
                <Input
                  id="ax-acc"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="20016"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ax-pin" className="text-xs text-foreground">
                  Account PIN *
                </Label>
                <Input
                  id="ax-pin"
                  type="password"
                  value={accountPin}
                  onChange={(e) => setAccountPin(e.target.value)}
                  placeholder="331421"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ax-entity" className="text-xs text-foreground">
                  Account Entity *
                </Label>
                <Input
                  id="ax-entity"
                  value={accountEntity}
                  onChange={(e) => setAccountEntity(e.target.value)}
                  placeholder="DXB / DAC"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ax-cc" className="text-xs text-foreground">
                  Country Code *
                </Label>
                <Input
                  id="ax-cc"
                  value={accountCountryCode}
                  onChange={(e) => setAccountCountryCode(e.target.value)}
                  placeholder="AE / BD"
                  maxLength={2}
                  required
                />
              </div>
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
