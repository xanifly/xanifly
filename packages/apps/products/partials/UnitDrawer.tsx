import { useEffect, useState } from "react";
import { AlertCircleIcon, Loader2 } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Switch,
  toast,
} from "xanos/ui";
import { ProductUnitModel } from "../db";
import {
  mapUnitRow,
  unwrapMutationRow,
  type ProductUnitRow,
} from "../lib/productUtils";

export function UnitDrawer({
  open,
  orgId,
  unit,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  unit: ProductUnitRow | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: ProductUnitRow, isNew: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [allowDecimal, setAllowDecimal] = useState(false);
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (unit) {
      setName(unit.name);
      setShortName(unit.shortName);
      setAllowDecimal(unit.allowDecimal);
      setStatus(unit.status);
    } else {
      setName("");
      setShortName("");
      setAllowDecimal(false);
      setStatus("active");
    }
  }, [open, unit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanShort = shortName.trim();
    if (!cleanName || !cleanShort) {
      setError("Unit name and short code are required.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        organization: orgId,
        name: cleanName,
        shortName: cleanShort,
        allowDecimal,
        status,
      };

      let savedId: number;
      if (unit) {
        await ProductUnitModel.update({
          where: { id: unit.id },
          data: payload,
        });
        savedId = unit.id;
      } else {
        const created = await ProductUnitModel.create({
          data: payload,
        });
        const createdRow = unwrapMutationRow(created);
        savedId = Number(createdRow?.id ?? 0);
      }

      const fresh = savedId ? await ProductUnitModel.findById(savedId) : null;
      const saved = mapUnitRow(fresh ?? { id: savedId, ...payload });
      toast.add({
        title: unit ? `${saved.name} updated.` : `${saved.name} unit created.`,
        type: "success",
      });
      onSaved(saved, !unit);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save unit.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <SheetTitle>{unit ? "Edit Unit" : "New Unit"}</SheetTitle>
          <SheetDescription>
            Define measurement units such as pcs, kg, box, or liter.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="unit-name">Unit Name</Label>
                  <Input
                    id="unit-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Kilogram"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="unit-short">Short Code</Label>
                  <Input
                    id="unit-short"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="e.g. kg"
                    required
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Status</Label>
                <Select
                  value={status}
                  onValueChange={(v) =>
                    setStatus(v === "inactive" ? "inactive" : "active")
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {status === "inactive" ? "Inactive" : "Active"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="unit-decimal">Allow Decimal Quantities</Label>
                  <p className="text-xs text-muted-foreground">
                    Enable fractional quantities like 0.5 kg or 1.25 liter.
                  </p>
                </div>
                <Switch
                  id="unit-decimal"
                  checked={allowDecimal}
                  onCheckedChange={setAllowDecimal}
                />
              </div>
            </div>
          </ScrollArea>

          <SheetFooter className="flex-row flex-wrap items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              {unit ? "Save Changes" : "Create Unit"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
