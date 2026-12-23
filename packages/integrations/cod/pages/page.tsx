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

export default function CodIntegrationPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [label, setLabel] = useState("Cash on Delivery (COD)");
  const [extraFee, setExtraFee] = useState("0");
  const [maxOrderAmount, setMaxOrderAmount] = useState("");
  const [instructions, setInstructions] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onOpen = () => setDrawerOpen(true);
    window.addEventListener("xanos:cod:connect", onOpen);
    return () => window.removeEventListener("xanos:cod:connect", onOpen);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId) {
      toast.add({ title: "Organization not found.", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/integrations/cod/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId,
          label: label.trim() || undefined,
          extraFee: extraFee.trim() || "0",
          maxOrderAmount: maxOrderAmount.trim() || undefined,
          instructions: instructions.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to enable Cash on Delivery.");
      }

      setDrawerOpen(false);
      toast.add({
        title: "Cash on Delivery (COD) enabled!",
        type: "success",
      });
      window.location.reload();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error
            ? err.message
            : "Failed to enable Cash on Delivery.",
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
            About Cash on Delivery (COD)
          </h2>
          <p>
            Accept pay-on-delivery orders with optional handling fees, maximum
            order caps, and customer checkout instructions — no gateway API keys
            required.
          </p>
        </section>

        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Key Capabilities
          </h3>
          <ul className="space-y-2">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Optional COD handling fee added to order totals.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>Maximum order value cap to reduce high-value return risk.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
              <span>
                Works seamlessly with courier COD collection (Steadfast, Pathao,
                RedX, eCourier, Paperfly).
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
              <span>Enable &amp; configure COD rules</span>
            </div>
            <p className="mt-2 pl-8 text-[13px]">
              Click <strong>Get started</strong> at the top right (or the button
              below) to set your COD handling fee, optional order limit, and
              customer instructions.
            </p>
            <div className="mt-3 ml-8">
              <Button
                type="button"
                size="sm"
                onClick={() => setDrawerOpen(true)}
              >
                Configure COD
              </Button>
            </div>
            <div className="mt-2.5 ml-8 flex items-start gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-700 dark:text-blue-300">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Leave <strong>Max Order Amount</strong> blank to allow COD on
                orders of any size.
              </span>
            </div>
          </div>
        </section>
      </article>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
          <SheetHeader className="border-b px-5 py-4">
            <SheetTitle>Configure Cash on Delivery</SheetTitle>
            <SheetDescription>
              Set optional fees, order caps, and delivery payment notes.
            </SheetDescription>
          </SheetHeader>

          <form
            onSubmit={handleSave}
            className="flex flex-1 flex-col gap-4 p-5"
          >
            <div className="space-y-1.5">
              <Label htmlFor="cod-label" className="text-xs text-foreground">
                Display Label
              </Label>
              <Input
                id="cod-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Cash on Delivery (COD)"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cod-fee" className="text-xs text-foreground">
                  Extra COD Fee
                </Label>
                <Input
                  id="cod-fee"
                  type="number"
                  min="0"
                  step="0.01"
                  value={extraFee}
                  onChange={(e) => setExtraFee(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cod-max" className="text-xs text-foreground">
                  Max Order Amount
                </Label>
                <Input
                  id="cod-max"
                  type="number"
                  min="0"
                  step="1"
                  value={maxOrderAmount}
                  onChange={(e) => setMaxOrderAmount(e.target.value)}
                  placeholder="Unlimited"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cod-notes" className="text-xs text-foreground">
                Customer Instructions (optional)
              </Label>
              <Textarea
                id="cod-notes"
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Please keep exact cash ready upon delivery."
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
                Save &amp; Enable
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
