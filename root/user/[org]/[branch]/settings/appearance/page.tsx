import { useState } from "react";
import { AlertCircleIcon, CheckCircle2, Printer } from "lucide-react";
import { cn } from "cn";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useUserBranchWorkspace } from "@/hooks";
import { ACTIVE_CARD_RING_CLASS } from "@/lib/utils";

const ACCENT_PRESETS = [
  { id: "blue", label: "Blue", swatchClass: "bg-blue-600" },
  { id: "neutral", label: "Monochrome", swatchClass: "bg-foreground" },
  { id: "indigo", label: "Indigo", swatchClass: "bg-indigo-600" },
  { id: "emerald", label: "Emerald", swatchClass: "bg-emerald-600" },
  { id: "amber", label: "Amber", swatchClass: "bg-amber-600" },
  { id: "rose", label: "Rose", swatchClass: "bg-rose-600" },
] as const;

export default function OrganizationAppearanceSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const [accent, setAccent] = useState<string>("blue");
  const [showLogoOnReceipts, setShowLogoOnReceipts] = useState(true);
  const [showBranchContact, setShowBranchContact] = useState(true);
  const [receiptFooter, setReceiptFooter] = useState(
    "Thank you for doing business with us!",
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (!workspace) return null;
  const { org } = workspace;

  if (!org.isOwner) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertDescription>
          Only the organization owner can manage branding and document styling.
        </AlertDescription>
      </Alert>
    );
  }

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg("Branding and document preferences saved.");
  };

  return (
    <form onSubmit={handleSaveBranding} className="flex flex-col gap-6">
      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      <Card className="shadow-none">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <Printer className="size-4 text-muted-foreground" />
              Branding &amp; Print Documents
            </CardTitle>
            <Badge variant="outline">Owner</Badge>
          </div>
          <CardDescription>
            Customize accent highlights, invoices, and POS receipt headers for{" "}
            {org.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label>Brand accent color</Label>
            <div className="flex flex-wrap gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const selected = accent === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAccent(preset.id)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      selected
                        ? cn(ACTIVE_CARD_RING_CLASS, "font-medium")
                        : "border-border hover:border-foreground/25",
                    )}
                  >
                    <span
                      className={cn("size-3 rounded-full", preset.swatchClass)}
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="toggle-logo-receipt">
                Show organization logo on invoices &amp; receipts
              </Label>
              <span className="text-xs text-muted-foreground">
                Includes your square logo at the top of generated PDFs and
                receipts.
              </span>
            </div>
            <Switch
              id="toggle-logo-receipt"
              checked={showLogoOnReceipts}
              onCheckedChange={setShowLogoOnReceipts}
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="toggle-branch-contact">
                Include branch phone &amp; address
              </Label>
              <span className="text-xs text-muted-foreground">
                Prints the active branch contact details under the organization
                header.
              </span>
            </div>
            <Switch
              id="toggle-branch-contact"
              checked={showBranchContact}
              onCheckedChange={setShowBranchContact}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="receipt-footer-note">
              Default invoice / receipt footer note
            </Label>
            <Textarea
              id="receipt-footer-note"
              rows={2}
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              placeholder="Thank you for your business!"
            />
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t py-3">
          <Button type="submit">Save Branding</Button>
        </CardFooter>
      </Card>
    </form>
  );
}
