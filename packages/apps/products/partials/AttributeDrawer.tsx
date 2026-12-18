import { useEffect, useState } from "react";
import { AlertCircleIcon, Loader2, X } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Badge,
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
  toast,
} from "xanos/ui";
import { ProductAttributeModel } from "../db";
import {
  mapAttributeRow,
  slugify,
  unwrapMutationRow,
  type ProductAttributeRow,
} from "../lib/productUtils";

export function AttributeDrawer({
  open,
  orgId,
  attribute,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  attribute: ProductAttributeRow | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: ProductAttributeRow, isNew: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [values, setValues] = useState<string[]>([]);
  const [valInput, setValInput] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setValInput("");
    if (attribute) {
      setName(attribute.name);
      setSlug(attribute.slug);
      setSlugEdited(true);
      setValues(attribute.values ?? []);
      setStatus(attribute.status);
    } else {
      setName("");
      setSlug("");
      setSlugEdited(false);
      setValues([]);
      setStatus("active");
    }
  }, [open, attribute]);

  const addValuesFromRaw = (raw: string, current: string[] = values): string[] => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return current;
    const existingLower = new Set(current.map((v) => v.toLowerCase()));
    const additions = parts.filter((p) => !existingLower.has(p.toLowerCase()));
    const next = [...current, ...additions];
    setValues(next);
    setValInput("");
    return next;
  };

  const removeValueAt = (idx: number) => {
    setValues((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSlug = slugify(slug.trim() || cleanName);
    if (!cleanName) {
      setError("Attribute name is required.");
      return;
    }
    if (!cleanSlug) {
      setError("A valid slug is required.");
      return;
    }

    const finalValues = valInput.trim()
      ? addValuesFromRaw(valInput, values)
      : values;

    setSaving(true);
    setError(null);
    try {
      const payload = {
        organization: orgId,
        name: cleanName,
        slug: cleanSlug,
        values: finalValues,
        status,
      };

      let savedId: number;
      if (attribute) {
        await ProductAttributeModel.update({
          where: { id: attribute.id },
          data: payload,
        });
        savedId = attribute.id;
      } else {
        const created = await ProductAttributeModel.create({ data: payload });
        savedId = Number(unwrapMutationRow(created)?.id ?? 0);
      }

      const fresh = savedId
        ? await ProductAttributeModel.findById(savedId)
        : null;
      const saved = mapAttributeRow(fresh ?? { id: savedId, ...payload });
      toast.add({
        title: attribute
          ? `${saved.name} updated.`
          : `${saved.name} created.`,
        type: "success",
      });
      onSaved(saved, !attribute);
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save attribute.",
      );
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
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <SheetTitle>
            {attribute ? "Edit Attribute" : "Add Attribute"}
          </SheetTitle>
          <SheetDescription>
            Save reusable variant options and preset values for fast product
            creation.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <ScrollArea className="min-h-0 flex-1">
            <fieldset disabled={saving} className="flex min-w-0 flex-col gap-4 p-4 sm:p-6">
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_130px]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="attr-name">Attribute Name</Label>
                  <Input
                    id="attr-name"
                    value={name}
                    onChange={(e) => {
                      const next = e.target.value;
                      setName(next);
                      if (!slugEdited) setSlug(slugify(next));
                    }}
                    placeholder="e.g. Size, Color, Material"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label>Status</Label>
                  <Select
                    value={status}
                    onValueChange={(val) =>
                      setStatus(val === "inactive" ? "inactive" : "active")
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
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="attr-slug">Slug</Label>
                <Input
                  id="attr-slug"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="auto-generated"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Preset Values</Label>
                <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-input bg-transparent px-2.5 py-2 text-xs shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
                  {values.map((val, idx) => (
                    <Badge
                      key={`${val}-${idx}`}
                      variant="secondary"
                      className="gap-1 pr-1"
                    >
                      <span>{val}</span>
                      <button
                        type="button"
                        onClick={() => removeValueAt(idx)}
                        className="rounded-full p-0.5 hover:bg-muted"
                        aria-label={`Remove ${val}`}
                      >
                        <X className="size-2.5" />
                      </button>
                    </Badge>
                  ))}
                  <input
                    type="text"
                    value={valInput}
                    onChange={(e) => setValInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addValuesFromRaw(valInput);
                      } else if (
                        e.key === "Backspace" &&
                        !valInput &&
                        values.length > 0
                      ) {
                        removeValueAt(values.length - 1);
                      }
                    }}
                    onBlur={() => {
                      if (valInput.trim()) addValuesFromRaw(valInput);
                    }}
                    placeholder={
                      values.length === 0
                        ? "Type value & press Enter (e.g. S, M, L, XL)"
                        : "Add value..."
                    }
                    className="min-w-[140px] flex-1 bg-transparent py-0.5 text-xs outline-none placeholder:text-muted-foreground"
                  />
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Press Enter or comma to add multiple preset values.
                </span>
              </div>
            </fieldset>
          </ScrollArea>

          <SheetFooter className="flex-row flex-wrap justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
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
              {attribute ? "Save Changes" : "Create Attribute"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
