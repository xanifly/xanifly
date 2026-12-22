import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Copy, Info, Loader2 } from "lucide-react";
import { Auth, OrganizationIntegrationModel, saveOrgIntegration } from "xanos";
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

export default function WhatsAppIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const user = Auth.data();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [saving, setSaving] = useState(false);

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/whatsapp`
      : "/api/webhooks/whatsapp";

  // Triggered by "Get started" button in config.ts
  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:whatsapp:connect", onOpen);
    return () => window.removeEventListener("xanos:whatsapp:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !phoneNumberId.trim() || !accessToken.trim()) {
      toast.add({
        title: "Phone Number ID and Access Token are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const cleanId = phoneNumberId.trim();
      const existing: any = await OrganizationIntegrationModel.findOne({
        where: {
          organization: orgId,
          integration: "whatsapp",
          identifier: cleanId,
        },
      });
      await saveOrgIntegration(
        orgId,
        {
          id: existing ? Number(existing.id) : undefined,
          integrationId: "whatsapp",
          label: label.trim() || `WhatsApp ${cleanId.slice(-4)}`,
          identifier: cleanId,
          branchId: "all",
          config: {
            phoneNumberId: cleanId,
            accessToken: accessToken.trim(),
            secret: accessToken.trim(),
          },
        },
        user?.id,
      );
      setLabel("");
      setPhoneNumberId("");
      setAccessToken("");
      setDrawerOpen(false);
      toast.add({ title: "WhatsApp connected successfully!", type: "success" });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to connect WhatsApp.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <article className="space-y-8 text-sm leading-relaxed text-muted-foreground">
        {/* Intro */}
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-foreground">
            Connect WhatsApp Business Cloud API
          </h2>
          <p>
            Connect your official WhatsApp Business number to receive and reply
            to customer messages, images, voice notes, videos, documents, and
            locations directly inside <strong>Xanifly Chat</strong>.
          </p>
        </section>

        {/* Prerequisites */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Before You Start
          </h3>
          <ul className="space-y-2">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                A <strong>Meta Developer account</strong> and a{" "}
                <strong>Meta Business Portfolio</strong> with Admin access.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                A dedicated phone number for production (it cannot be actively
                used on the regular WhatsApp mobile app at the same time).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                For testing only, you can use the free{" "}
                <strong>Meta test phone number</strong> right away.
              </span>
            </li>
          </ul>
        </section>

        {/* Step-by-Step Guide */}
        <section className="space-y-5">
          <h3 className="text-sm font-semibold text-foreground">
            Step-by-Step Setup Guide
          </h3>

          <div className="space-y-4">
            {/* Step 1 */}
            <div className="rounded-xl border bg-card/40 p-4">
              <div className="flex items-center gap-2.5 font-medium text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  1
                </span>
                <span>Open your Meta App &amp; enable WhatsApp</span>
              </div>
              <ol className="mt-2.5 list-decimal space-y-1 pl-9 text-[13px]">
                <li>
                  Go to <strong>developers.facebook.com</strong> and open your
                  app (or create a new <strong>Business</strong> app).
                </li>
                <li>
                  Add the <strong>WhatsApp</strong> product and open{" "}
                  <strong>WhatsApp → API Setup</strong> (or{" "}
                  <strong>Basic setup → Step 1. Try it out</strong>).
                </li>
              </ol>
            </div>

            {/* Step 2 */}
            <div className="rounded-xl border bg-card/40 p-4">
              <div className="flex items-center gap-2.5 font-medium text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  2
                </span>
                <span>Copy your Phone Number ID</span>
              </div>
              <p className="mt-2 pl-8 text-[13px]">
                Under the selected phone number in Meta Dashboard, copy the
                numeric <strong>Phone Number ID</strong> (usually 15 digits,
                e.g. <code className="text-foreground">1500625199806645</code>).
              </p>
              <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Do <strong>not</strong> paste the display phone number (like{" "}
                  <code>+1 555-630-5219</code>). Always use the numeric{" "}
                  <strong>Phone Number ID</strong>.
                </span>
              </div>
            </div>

            {/* Step 3 */}
            <div className="rounded-xl border bg-card/40 p-4">
              <div className="flex items-center gap-2.5 font-medium text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  3
                </span>
                <span>Generate a Permanent Access Token</span>
              </div>
              <p className="mt-2 pl-8 text-[13px]">
                The temporary token shown on the API Setup page{" "}
                <strong>expires in 24 hours</strong>. For production, create a
                permanent token:
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-12 text-[13px]">
                <li>
                  Open <strong>Meta Business Settings → Users → System Users</strong>.
                </li>
                <li>
                  Create a System User (Admin role) and assign your{" "}
                  <strong>WhatsApp Business Account</strong> and{" "}
                  <strong>Meta App</strong>.
                </li>
                <li>
                  Click <strong>Generate New Token</strong>, select expiration{" "}
                  <strong>Never</strong>, and enable:
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">
                    <li>
                      <code className="text-foreground">
                        whatsapp_business_messaging
                      </code>
                    </li>
                    <li>
                      <code className="text-foreground">
                        whatsapp_business_management
                      </code>
                    </li>
                  </ul>
                </li>
                <li>Copy and store the generated token safely.</li>
              </ol>
            </div>

            {/* Step 4 */}
            <div className="rounded-xl border bg-card/40 p-4">
              <div className="flex items-center gap-2.5 font-medium text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  4
                </span>
                <span>Connect inside Xanifly</span>
              </div>
              <ol className="mt-2.5 list-decimal space-y-1 pl-9 text-[13px]">
                <li>
                  Click <strong>Get started</strong> at the top right of this
                  page to open the connection drawer.
                </li>
                <li>
                  Enter an optional <strong>Display Label</strong> (e.g.{" "}
                  <em>Main Support</em>), your <strong>Phone Number ID</strong>,
                  and your <strong>Access Token</strong>.
                </li>
                <li>
                  Click <strong>Connect WhatsApp</strong>.
                </li>
              </ol>
            </div>

            {/* Step 5 */}
            <div className="rounded-xl border bg-card/40 p-4">
              <div className="flex items-center gap-2.5 font-medium text-foreground">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  5
                </span>
                <span>Configure the Webhook in Meta</span>
              </div>
              <ol className="mt-2.5 list-decimal space-y-1 pl-9 text-[13px]">
                <li>
                  In Meta Developer Dashboard, go to{" "}
                  <strong>Webhooks → Whatsapp Business Account</strong> (or{" "}
                  <strong>WhatsApp → Configuration</strong>).
                </li>
                <li>
                  Paste the <strong>Callback URL</strong> below and enter your
                  server&apos;s verify token (
                  <code className="text-foreground">
                    META_WEBHOOK_VERIFY_TOKEN
                  </code>
                  ).
                </li>
                <li>
                  Click <strong>Verify and save</strong>, then subscribe to the{" "}
                  <strong>messages</strong> webhook field.
                </li>
              </ol>

              <div className="mt-3 ml-8 space-y-2 rounded-lg border bg-muted/40 p-3">
                <div className="text-xs font-semibold text-foreground">
                  Webhook Callback URL
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={webhookUrl}
                    className="h-9 bg-background font-mono text-xs text-foreground"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9 shrink-0"
                    title="Copy webhook URL"
                    onClick={() => {
                      void navigator.clipboard?.writeText(webhookUrl);
                      toast.add({
                        title: "Webhook URL copied!",
                        type: "success",
                      });
                    }}
                  >
                    <Copy className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  While your Meta App is <strong>Unpublished</strong>, Meta only
                  delivers dashboard <strong>Test</strong> webhook events.
                  Complete <strong>Business Verification</strong> and{" "}
                  <strong>Publish</strong> your app to receive real customer
                  messages automatically.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Troubleshooting */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Troubleshooting
          </h3>
          <div className="divide-y rounded-xl border bg-card/30 text-[13px]">
            <div className="p-3.5">
              <div className="font-medium text-foreground">
                Outbound messages stopped sending after 24 hours
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                You are likely using a temporary test token. Follow Step 3 to
                generate a permanent <strong>System User</strong> token and
                update the connection.
              </p>
            </div>
            <div className="p-3.5">
              <div className="font-medium text-foreground">
                Incoming messages are not appearing in Chat
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Confirm your saved identifier is the numeric{" "}
                <strong>Phone Number ID</strong>, the <strong>messages</strong>{" "}
                webhook field is subscribed, and your Meta App is{" "}
                <strong>Published</strong>.
              </p>
            </div>
            <div className="p-3.5">
              <div className="font-medium text-foreground">
                Can I connect multiple WhatsApp numbers?
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Yes. Click <strong>Get started</strong> again to connect another
                number — each conversation automatically displays which WhatsApp
                number received it.
              </p>
            </div>
          </div>
        </section>
      </article>

      {/* Connect WhatsApp Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect WhatsApp Number</SheetTitle>
            <SheetDescription>
              Paste your Phone Number ID and Cloud API Access Token from Meta
              Developer Dashboard.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="wa-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="wa-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Xanifly Support"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wa-phone-id" className="text-xs text-foreground">
                Phone Number ID *
              </Label>
              <Input
                id="wa-phone-id"
                value={phoneNumberId}
                onChange={(e) => setPhoneNumberId(e.target.value)}
                placeholder="e.g. 1500625199806645"
                className="font-mono text-xs"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Copy the numeric ID below your phone number — not the phone
                number itself.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wa-token" className="text-xs text-foreground">
                Cloud API Access Token *
              </Label>
              <Input
                id="wa-token"
                type="password"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder="EAA..."
                className="font-mono text-xs"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Test tokens expire in 24 hours. Use a System User permanent
                token for production.
              </p>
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
                Connect WhatsApp
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
