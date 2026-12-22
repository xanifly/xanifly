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
  Textarea,
  toast,
} from "xanos/ui";

export default function ManualCourierIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [courierName, setCourierName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [trackingUrlTemplate, setTrackingUrlTemplate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:manual-courier:connect", onOpen);
    return () =>
      window.removeEventListener("xanos:manual-courier:connect", onOpen);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !courierName.trim()) {
      toast.add({
        title: "Courier name is required.",
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/manual-courier/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          courierName: courierName.trim(),
          contactPhone: contactPhone.trim() || undefined,
          trackingUrlTemplate: trackingUrlTemplate.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to save custom courier.");
      }

      setCourierName("");
      setContactPhone("");
      setTrackingUrlTemplate("");
      setNotes("");
      setDrawerOpen(false);
      toast.add({
        title: "Custom courier added successfully!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to save custom courier.",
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
            About Manual / Custom Courier
          </h2>
          <p>
            Use your own delivery riders, Sundarban, SA Paribahan, regional
            transport, or freight partners with custom tracking links — no API
            credentials required.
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
                Add multiple custom couriers or local delivery fleets per
                organization.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Optional tracking URL template using{" "}
                <code className="text-foreground">{"{{tracking_id}}"}</code>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Store dispatch contact phone numbers and rider handover notes.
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
              <span>Add a Custom Courier</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Click <strong>Get started</strong> at the top right (or the button
              below), enter the courier or fleet name, and optionally set a
              tracking URL template.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Add Custom Courier
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Example template:{" "}
                <code>{"https://courier.example.com/track/{{tracking_id}}"}</code>
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Add Custom Courier</SheetTitle>
            <SheetDescription>
              Configure a manual carrier, freight line, or internal delivery
              fleet.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleSave}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="mc-name" className="text-xs text-foreground">
                Courier / Fleet Name *
              </Label>
              <Input
                id="mc-name"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="e.g. Sundarban Courier / In-House Riders"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mc-phone" className="text-xs text-foreground">
                Support / Dispatch Phone (optional)
              </Label>
              <Input
                id="mc-phone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+8801XXXXXXXXX"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mc-url" className="text-xs text-foreground">
                Tracking URL Template (optional)
              </Label>
              <Input
                id="mc-url"
                value={trackingUrlTemplate}
                onChange={(e) => setTrackingUrlTemplate(e.target.value)}
                placeholder="https://example.com/track/{{tracking_id}}"
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mc-notes" className="text-xs text-foreground">
                Notes / Handover Instructions (optional)
              </Label>
              <Textarea
                id="mc-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Pickup cutoff times, branch details, etc."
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
                Save Courier
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
