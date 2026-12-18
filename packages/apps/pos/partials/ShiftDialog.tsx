import { useEffect, useState } from "react";
import { AlertCircleIcon, Loader2 } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
  toast,
} from "xanos/ui";
import { closePosShift, openPosShift } from "../lib/posData";
import { formatMoney, type PosShiftRow } from "../lib/posUtils";

export function ShiftDialog({
  open,
  orgId,
  branchId,
  branchName,
  userId,
  currency,
  activeShift,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  branchId: number;
  branchName: string;
  userId: number;
  currency: string;
  activeShift: PosShiftRow | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const isClosing = Boolean(activeShift);
  const [cashText, setCashText] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNote("");
    setCashText(activeShift ? String(activeShift.expectedCash) : "0");
  }, [open, activeShift]);

  const parsedCash = Number(cashText || "0");
  const validCash = Number.isFinite(parsedCash) && parsedCash >= 0;
  const variance = activeShift
    ? Number((parsedCash - activeShift.expectedCash).toFixed(2))
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validCash) {
      setError("Enter a valid non-negative cash amount.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (isClosing && activeShift) {
        await closePosShift({
          shift: activeShift,
          userId,
          countedCash: parsedCash,
          note,
        });
        toast.add({
          title: `Shift ${activeShift.shiftNumber} closed.`,
          type: "success",
        });
      } else {
        const created = await openPosShift({
          orgId,
          branchId,
          userId,
          openingCash: parsedCash,
          note,
        });
        toast.add({
          title: `Shift ${created.shiftNumber} opened.`,
          type: "success",
        });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update register shift.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) onOpenChange(false);
      }}
    >
      <DialogContent className="sm:max-w-md shadow-none">
        <DialogHeader>
          <DialogTitle>
            {isClosing ? `Close Shift ${activeShift?.shiftNumber}` : "Open Register Shift"}
          </DialogTitle>
          <DialogDescription>
            {isClosing
              ? `Count cash in the ${branchName} drawer to reconcile this shift.`
              : `Enter opening cash float to start a new shift in ${branchName}.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {isClosing && activeShift && (
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/45 px-3.5 py-2.5 text-xs">
              <div className="flex flex-col">
                <span className="text-muted-foreground">Opening Float</span>
                <span className="font-mono font-semibold">
                  {formatMoney(activeShift.openingCash, currency)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground">Expected in Drawer</span>
                <span className="font-mono font-semibold">
                  {formatMoney(activeShift.expectedCash, currency)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground">Total Sales ({activeShift.salesCount})</span>
                <span className="font-mono font-semibold">
                  {formatMoney(activeShift.totalSales, currency)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground">Due / Non-Cash</span>
                <span className="font-mono font-semibold">
                  {formatMoney(
                    activeShift.cardSales +
                      activeShift.mobileSales +
                      activeShift.dueSales,
                    currency,
                  )}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="shift-cash">
              {isClosing
                ? `Counted Cash (${currency})`
                : `Opening Cash Float (${currency})`}
            </Label>
            <Input
              id="shift-cash"
              type="number"
              step="0.01"
              min="0"
              value={cashText}
              onChange={(e) => setCashText(e.target.value)}
              autoFocus
            />
            {isClosing && validCash && (
              <span
                className={`text-xs font-mono ${
                  variance < 0
                    ? "text-destructive"
                    : variance > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-muted-foreground"
                }`}
              >
                Variance: {variance >= 0 ? "+" : "-"}
                {formatMoney(Math.abs(variance), currency)}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="shift-note">Note (Optional)</Label>
            <Textarea
              id="shift-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isClosing ? "Explain any variance..." : "Morning shift..."
              }
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={isClosing ? "destructive" : "default"}
              disabled={saving}
            >
              {saving && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              {isClosing ? "Close Shift" : "Open Shift"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
