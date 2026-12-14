import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertCircleIcon,
  CheckCircle2,
  KeyRound,
  Plug,
  Search,
  Trash2,
} from "lucide-react";
import { xv } from "xanv";
import {
  BkashLogo,
  CourierBrandLogo,
  CustomWebhookLogo,
  SmsGatewayLogo,
  SslCommerzLogo,
  StripeLogo,
} from "@/components/brand/PlatformLogos";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUserBranchWorkspace } from "@/hooks";

type IntegrationCategory = "payments" | "shipping" | "messaging" | "developer";

type IntegrationDefinition = {
  id: string;
  name: string;
  description: string;
  category: IntegrationCategory;
  badge?: "Popular" | "Beta";
  renderLogo: () => ReactNode;
  glowColor: string;
  keyLabel: string;
  secretLabel: string;
};

type ConnectedIntegration = {
  id: string;
  apiKey: string;
  apiSecret: string;
  sandbox: boolean;
  connectedAt: string;
};

const INTEGRATIONS: IntegrationDefinition[] = [
  {
    id: "bkash",
    name: "bKash Merchant",
    description:
      "Accept tokenized bKash checkout payments directly on invoices and online orders.",
    category: "payments",
    badge: "Popular",
    renderLogo: () => <BkashLogo className="size-10 shrink-0" />,
    glowColor: "rgba(226, 19, 110, 0.16)",
    keyLabel: "App Key / Merchant Username",
    secretLabel: "App Secret / Password",
  },
  {
    id: "sslcommerz",
    name: "SSLCommerz",
    description:
      "Process local cards, mobile banking, and net banking through SSLCommerz.",
    category: "payments",
    badge: "Popular",
    renderLogo: () => <SslCommerzLogo className="size-10 shrink-0" />,
    glowColor: "rgba(29, 78, 216, 0.16)",
    keyLabel: "Store ID",
    secretLabel: "Store Password",
  },
  {
    id: "stripe",
    name: "Stripe",
    description:
      "Accept international Visa, Mastercard, and Apple Pay payments with Stripe.",
    category: "payments",
    renderLogo: () => <StripeLogo className="size-10 shrink-0" />,
    glowColor: "rgba(99, 91, 255, 0.16)",
    keyLabel: "Publishable Key",
    secretLabel: "Secret Key",
  },
  {
    id: "steadfast",
    name: "Steadfast Courier",
    description:
      "Create parcel bookings, print shipping labels, and sync COD tracking automatically.",
    category: "shipping",
    badge: "Popular",
    renderLogo: () => (
      <CourierBrandLogo
        colorClass="bg-emerald-600"
        className="size-10 shrink-0"
      />
    ),
    glowColor: "rgba(16, 185, 129, 0.16)",
    keyLabel: "API Key",
    secretLabel: "Secret Key",
  },
  {
    id: "pathao",
    name: "Pathao Courier",
    description:
      "Dispatch deliveries and track shipment statuses across branches with Pathao.",
    category: "shipping",
    renderLogo: () => (
      <CourierBrandLogo colorClass="bg-red-600" className="size-10 shrink-0" />
    ),
    glowColor: "rgba(220, 38, 38, 0.16)",
    keyLabel: "Client ID / Store ID",
    secretLabel: "Client Secret",
  },
  {
    id: "redx",
    name: "RedX Logistics",
    description:
      "Automate parcel creation and live delivery status updates using RedX.",
    category: "shipping",
    renderLogo: () => (
      <CourierBrandLogo colorClass="bg-rose-600" className="size-10 shrink-0" />
    ),
    glowColor: "rgba(225, 29, 72, 0.16)",
    keyLabel: "Access Token",
    secretLabel: "Pickup Store ID",
  },
  {
    id: "sms_gateway",
    name: "Bulk SMS Gateway",
    description:
      "Send automated order confirmations, OTPs, and delivery alerts via SMS.",
    category: "messaging",
    renderLogo: () => <SmsGatewayLogo className="size-10 shrink-0" />,
    glowColor: "rgba(245, 158, 11, 0.16)",
    keyLabel: "API Key / Sender ID",
    secretLabel: "API Secret",
  },
  {
    id: "webhooks",
    name: "Webhooks & API Keys",
    description:
      "Trigger real-time event payloads to your ERP, accounting tool, or external apps.",
    category: "developer",
    renderLogo: () => <CustomWebhookLogo className="size-10 shrink-0" />,
    glowColor: "rgba(249, 115, 22, 0.16)",
    keyLabel: "Webhook Endpoint URL",
    secretLabel: "Signing Secret",
  },
];

const CATEGORY_LABELS: Record<"all" | IntegrationCategory, string> = {
  all: "All",
  payments: "Payments",
  shipping: "Courier & Shipping",
  messaging: "SMS & Alerts",
  developer: "Developer",
};

const integrationSchema = xv.object({
  apiKey: xv.string().min(2),
});

function storageKey(orgId: number) {
  return `xanifly_org_integrations_${orgId}`;
}

export default function OrganizationIntegrationsSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const [tab, setTab] = useState<"all" | IntegrationCategory>("all");
  const [query, setQuery] = useState("");
  const [connected, setConnected] = useState<
    Record<string, ConnectedIntegration>
  >({});
  const [editing, setEditing] = useState<IntegrationDefinition | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [sandbox, setSandbox] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const orgId = workspace?.org.id ?? 0;

  useEffect(() => {
    if (!orgId || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(storageKey(orgId));
      setConnected(raw ? JSON.parse(raw) : {});
    } catch {
      setConnected({});
    }
  }, [orgId]);

  const persist = (next: Record<string, ConnectedIntegration>) => {
    setConnected(next);
    if (orgId && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(storageKey(orgId), JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return INTEGRATIONS.filter((item) => {
      if (tab !== "all" && item.category !== tab) return false;
      if (!needle) return true;
      return (
        item.name.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle)
      );
    });
  }, [tab, query]);

  if (!workspace) return null;
  const { org } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can configure third-party integrations.
        </AlertDescription>
      </Alert>
    );
  }

  const openConfig = (item: IntegrationDefinition) => {
    const existing = connected[item.id];
    setEditing(item);
    setApiKey(existing?.apiKey ?? "");
    setApiSecret(existing?.apiSecret ?? "");
    setSandbox(existing?.sandbox ?? false);
    setFormError(null);
    setSavedMsg(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError(null);
    try {
      const parsed = integrationSchema.parse({ apiKey: apiKey.trim() })!;
      persist({
        ...connected,
        [editing.id]: {
          id: editing.id,
          apiKey: parsed.apiKey,
          apiSecret: apiSecret.trim(),
          sandbox,
          connectedAt:
            connected[editing.id]?.connectedAt ?? new Date().toISOString(),
        },
      });
      const name = editing.name;
      setEditing(null);
      setSavedMsg(`${name} integration saved.`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save integration",
      );
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Integrations</h2>
          <p className="text-sm text-muted-foreground">
            Connect payment gateways, courier partners, SMS providers, and
            webhooks for {org.name}.
          </p>
        </div>
        <Badge variant="secondary">
          {Object.keys(connected).length} connected
        </Badge>
      </div>

      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "all" | IntegrationCategory)}
        >
          <TabsList variant="line">
            {(
              Object.entries(CATEGORY_LABELS) as Array<
                ["all" | IntegrationCategory, string]
              >
            ).map(([key, label]) => (
              <TabsTrigger key={key} value={key} className="px-3">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search integrations..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Empty className="border bg-card py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Plug />
            </EmptyMedia>
            <EmptyTitle>No integrations found</EmptyTitle>
            <EmptyDescription>
              No integrations matched &ldquo;{query.trim()}&rdquo;.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setTab("all");
                setQuery("");
              }}
            >
              Reset filters
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const entry = connected[item.id] ?? null;
            return (
              <Card
                key={item.id}
                size="sm"
                className="flex flex-col justify-between shadow-none"
                style={{
                  backgroundImage: `radial-gradient(100% 85% at 100% 0%, ${item.glowColor} 0%, transparent 65%)`,
                }}
              >
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <CardTitle className="text-base">{item.name}</CardTitle>
                    <CardDescription className="line-clamp-3">
                      {item.description}
                    </CardDescription>
                  </div>
                  {item.renderLogo()}
                </CardHeader>

                {entry && (
                  <CardContent className="pt-0">
                    <div className="flex items-center gap-1.5 truncate rounded-md border bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
                      <KeyRound className="size-3 shrink-0" />
                      <span className="truncate font-mono">
                        {entry.sandbox ? "Sandbox · " : ""}
                        {entry.apiKey}
                      </span>
                    </div>
                  </CardContent>
                )}

                <CardFooter className="justify-between border-t">
                  <span className="text-xs text-muted-foreground">
                    {CATEGORY_LABELS[item.category]}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => openConfig(item)}
                  >
                    {entry ? "Connected" : "Connect"}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="sm:max-w-md shadow-none">
          <DialogHeader>
            <DialogTitle>
              {editing && connected[editing.id]
                ? `Configure ${editing.name}`
                : `Connect ${editing?.name ?? ""}`}
            </DialogTitle>
            <DialogDescription>{editing?.description}</DialogDescription>
          </DialogHeader>

          {editing && (
            <form onSubmit={handleSave} className="flex flex-col gap-4">
              {formError && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="int-api-key">{editing.keyLabel}</Label>
                <Input
                  id="int-api-key"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Enter key or endpoint"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="int-api-secret">{editing.secretLabel}</Label>
                <Input
                  id="int-api-secret"
                  type="password"
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  placeholder="••••••••"
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="int-sandbox">Sandbox / Test mode</Label>
                  <span className="text-xs text-muted-foreground">
                    Use staging credentials before going live.
                  </span>
                </div>
                <Switch
                  id="int-sandbox"
                  checked={sandbox}
                  onCheckedChange={setSandbox}
                />
              </div>

              <DialogFooter className="flex-wrap justify-between gap-2 sm:justify-between">
                {connected[editing.id] ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      const next = { ...connected };
                      delete next[editing.id];
                      persist(next);
                      setEditing(null);
                      setSavedMsg(`${editing.name} disconnected.`);
                    }}
                  >
                    <Trash2 data-icon="inline-start" />
                    Disconnect
                  </Button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditing(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Save</Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
