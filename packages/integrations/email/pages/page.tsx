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
import type { SmtpEncryption } from "../client";

export default function EmailIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("587");
  const [encryption, setEncryption] = useState<SmtpEncryption>("tls");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fromName, setFromName] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [imapHost, setImapHost] = useState("");
  const [imapPort, setImapPort] = useState("993");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:email:connect", onOpen);
    return () => window.removeEventListener("xanos:email:connect", onOpen);
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !host.trim() || !username.trim() || !password.trim()) {
      toast.add({
        title: "SMTP Host, Username, and Password are required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/email/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          host: host.trim(),
          port: Number(port) || 587,
          encryption,
          username: username.trim(),
          password: password.trim(),
          fromEmail: fromEmail.trim() || username.trim(),
          fromName: fromName.trim() || undefined,
          imapHost: imapHost.trim() || undefined,
          imapPort: imapPort.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to connect Business Email.");
      }

      setPassword("");
      setDrawerOpen(false);
      toast.add({
        title: "Business Email (SMTP) connected!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to connect Business Email.",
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
            About Business Email (SMTP / IMAP)
          </h2>
          <p>
            Connect any standard business mailbox —{" "}
            <strong>Google Workspace / Gmail</strong>, <strong>Zoho Mail</strong>,{" "}
            <strong>cPanel / Namecheap</strong>, or <strong>Brevo SMTP</strong>{" "}
            — with encrypted credential storage.
          </p>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Key Capabilities
          </h3>
          <ul className="space-y-2">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Supports STARTTLS (587), SSL/TLS (465), or custom ports.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Optional IMAP settings ready for future inbox sync.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Want API-based transactional email instead? Use the{" "}
                <strong>Resend</strong> integration.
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
              <span>Gather your SMTP credentials</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              For <strong>Gmail / Google Workspace</strong>, enable 2-Step
              Verification and create an <strong>App Password</strong>. Use{" "}
              <code className="text-foreground">smtp.gmail.com</code> (Port{" "}
              <code className="text-foreground">587</code>, TLS).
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
              below) and enter your SMTP host, port, username, and password.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Connect SMTP Email
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Make sure SPF &amp; DKIM records are set on your domain so
                emails don&apos;t land in spam.
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Connect Business Email</SheetTitle>
            <SheetDescription>
              Configure your SMTP (and optional IMAP) server credentials.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleConnect}
            className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="em-label" className="text-xs text-foreground">
                Display Label (optional)
              </Label>
              <Input
                id="em-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Support Mailbox"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="em-host" className="text-xs text-foreground">
                  SMTP Host *
                </Label>
                <Input
                  id="em-host"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="smtp.gmail.com"
                  className="font-mono text-xs"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="em-port" className="text-xs text-foreground">
                  Port *
                </Label>
                <Input
                  id="em-port"
                  type="number"
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  placeholder="587"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-foreground">Encryption</Label>
              <Select
                value={encryption}
                onValueChange={(v) =>
                  setEncryption((v as SmtpEncryption) || "tls")
                }
              >
                <SelectTrigger className="w-full text-xs">
                  <SelectValue>
                    {encryption === "ssl"
                      ? "SSL / TLS (Port 465)"
                      : encryption === "none"
                        ? "None"
                        : "STARTTLS (Port 587)"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tls">STARTTLS (Port 587)</SelectItem>
                  <SelectItem value="ssl">SSL / TLS (Port 465)</SelectItem>
                  <SelectItem value="none">None</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="em-user" className="text-xs text-foreground">
                Username *
              </Label>
              <Input
                id="em-user"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="support@yourdomain.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="em-pass" className="text-xs text-foreground">
                Password / App Password *
              </Label>
              <Input
                id="em-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="em-from" className="text-xs text-foreground">
                  From Email
                </Label>
                <Input
                  id="em-from"
                  type="email"
                  value={fromEmail}
                  onChange={(e) => setFromEmail(e.target.value)}
                  placeholder="Defaults to username"
                />
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="em-from-name"
                  className="text-xs text-foreground"
                >
                  Sender Name
                </Label>
                <Input
                  id="em-from-name"
                  value={fromName}
                  onChange={(e) => setFromName(e.target.value)}
                  placeholder="Support Team"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t pt-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="em-imap" className="text-xs text-foreground">
                  IMAP Host (optional)
                </Label>
                <Input
                  id="em-imap"
                  value={imapHost}
                  onChange={(e) => setImapHost(e.target.value)}
                  placeholder="imap.gmail.com"
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label
                  htmlFor="em-imap-port"
                  className="text-xs text-foreground"
                >
                  IMAP Port
                </Label>
                <Input
                  id="em-imap-port"
                  type="number"
                  value={imapPort}
                  onChange={(e) => setImapPort(e.target.value)}
                  placeholder="993"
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
