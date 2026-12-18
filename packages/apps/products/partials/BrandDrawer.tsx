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
  Textarea,
  toast,
} from "xanos/ui";
import { ProductBrandModel } from "../db";
import {
  mapBrandRow,
  slugify,
  unwrapMutationRow,
  type ProductBrandRow,
} from "../lib/productUtils";
import { ImageUploadField } from "./ImageUploadField";

export function BrandDrawer({
  open,
  orgId,
  brand,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  brand: ProductBrandRow | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: ProductBrandRow, isNew: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setLogoFile(null);
    setRemoveLogo(false);
    if (brand) {
      setName(brand.name);
      setSlug(brand.slug);
      setSlugEdited(true);
      setDescription(brand.description ?? "");
      setStatus(brand.status);
    } else {
      setName("");
      setSlug("");
      setSlugEdited(false);
      setDescription("");
      setStatus("active");
    }
  }, [open, brand]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSlug = slugify(slug.trim() || cleanName);
    if (!cleanName) {
      setError("Brand name is required.");
      return;
    }
    if (!cleanSlug) {
      setError("A valid brand slug is required.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        organization: orgId,
        name: cleanName,
        slug: cleanSlug,
        description: description.trim() || null,
        status,
        ...(logoFile ? { logo: logoFile } : removeLogo ? { logo: null } : {}),
      };

      let savedId: number;
      if (brand) {
        await ProductBrandModel.update({
          where: { id: brand.id },
          data: payload,
        });
        savedId = brand.id;
      } else {
        const created = await ProductBrandModel.create({
          data: payload,
        });
        const createdRow = unwrapMutationRow(created);
        savedId = Number(createdRow?.id ?? 0);
      }

      const fresh = savedId ? await ProductBrandModel.findById(savedId) : null;
      const saved = mapBrandRow(fresh ?? { id: savedId, ...payload });
      toast.add({
        title: brand ? `${saved.name} updated.` : `${saved.name} brand created.`,
        type: "success",
      });
      onSaved(saved, !brand);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save brand.");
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
          <SheetTitle>{brand ? "Edit Brand" : "New Brand"}</SheetTitle>
          <SheetDescription>
            Manage manufacturers, labels, and product brands.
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

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="brand-name">Brand Name</Label>
                <Input
                  id="brand-name"
                  value={name}
                  onChange={(e) => {
                    const next = e.target.value;
                    setName(next);
                    if (!slugEdited) setSlug(slugify(next));
                  }}
                  placeholder="e.g. Nike"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="brand-slug">Slug</Label>
                  <Input
                    id="brand-slug"
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="nike"
                  />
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
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="brand-desc">Description</Label>
                <Textarea
                  id="brand-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional brand details..."
                />
              </div>

              <ImageUploadField
                label="Brand Logo"
                valueUrl={brand?.logo ?? null}
                file={logoFile}
                removed={removeLogo}
                accept="image/jpeg,image/png,image/webp,image/svg+xml"
                hint="PNG, JPG, WEBP, or SVG up to 2MB."
                onChangeFile={(file) => {
                  setLogoFile(file);
                  setRemoveLogo(false);
                }}
                onRemove={() => {
                  setLogoFile(null);
                  setRemoveLogo(true);
                }}
                onError={setError}
              />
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
              {brand ? "Save Changes" : "Create Brand"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
