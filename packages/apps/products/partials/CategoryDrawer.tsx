import { useEffect, useMemo, useState } from "react";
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
import { ProductCategoryModel } from "../db";
import {
  mapCategoryRow,
  slugify,
  unwrapMutationRow,
  type ProductCategoryRow,
} from "../lib/productUtils";
import { ImageUploadField } from "./ImageUploadField";

export function CategoryDrawer({
  open,
  orgId,
  category,
  categories,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  category: ProductCategoryRow | null;
  categories: readonly ProductCategoryRow[];
  onOpenChange: (open: boolean) => void;
  onSaved: (saved: ProductCategoryRow, isNew: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [parentId, setParentId] = useState<string>("none");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setImageFile(null);
    setRemoveImage(false);
    if (category) {
      setName(category.name);
      setSlug(category.slug);
      setSlugEdited(true);
      setParentId(category.parentId ? String(category.parentId) : "none");
      setDescription(category.description ?? "");
      setStatus(category.status);
    } else {
      setName("");
      setSlug("");
      setSlugEdited(false);
      setParentId("none");
      setDescription("");
      setStatus("active");
    }
  }, [open, category]);

  const parentOptions = useMemo(() => {
    if (!category) return categories;
    const blocked = new Set<number>([category.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const item of categories) {
        if (item.parentId && blocked.has(item.parentId) && !blocked.has(item.id)) {
          blocked.add(item.id);
          changed = true;
        }
      }
    }
    return categories.filter((c) => !blocked.has(c.id));
  }, [categories, category]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSlug = slugify(slug.trim() || cleanName);
    if (!cleanName) {
      setError("Category name is required.");
      return;
    }
    if (!cleanSlug) {
      setError("A valid category slug is required.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        organization: orgId,
        parent: parentId === "none" ? null : Number(parentId),
        name: cleanName,
        slug: cleanSlug,
        description: description.trim() || null,
        status,
        ...(imageFile ? { image: imageFile } : removeImage ? { image: null } : {}),
      };

      let savedId: number;
      if (category) {
        await ProductCategoryModel.update({
          where: { id: category.id },
          data: payload,
        });
        savedId = category.id;
      } else {
        const created = await ProductCategoryModel.create({
          data: payload,
        });
        const createdRow = unwrapMutationRow(created);
        savedId = Number(createdRow?.id ?? 0);
      }

      const fresh = savedId ? await ProductCategoryModel.findById(savedId) : null;
      const saved = mapCategoryRow(fresh ?? { id: savedId, ...payload });
      toast.add({
        title: category
          ? `${saved.name} updated.`
          : `${saved.name} category created.`,
        type: "success",
      });
      onSaved(saved, !category);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save category.");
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
          <SheetTitle>{category ? "Edit Category" : "New Category"}</SheetTitle>
          <SheetDescription>
            Group products under clear categories and parent collections.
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
                <Label htmlFor="cat-name">Category Name</Label>
                <Input
                  id="cat-name"
                  value={name}
                  onChange={(e) => {
                    const next = e.target.value;
                    setName(next);
                    if (!slugEdited) setSlug(slugify(next));
                  }}
                  placeholder="e.g. Men's T-Shirts"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cat-slug">Slug</Label>
                <Input
                  id="cat-slug"
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="mens-t-shirts"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Parent Category</Label>
                  <Select
                    value={parentId}
                    onValueChange={(v) => setParentId(v ?? "none")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>
                        {parentId === "none"
                          ? "None (Top level)"
                          : (parentOptions.find(
                              (item) => String(item.id) === parentId,
                            )?.name ?? "None (Top level)")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None (Top level)</SelectItem>
                      {parentOptions.map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                <Label htmlFor="cat-desc">Description</Label>
                <Textarea
                  id="cat-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional category notes..."
                />
              </div>

              <ImageUploadField
                label="Category Image"
                valueUrl={category?.image ?? null}
                file={imageFile}
                removed={removeImage}
                accept="image/jpeg,image/png,image/webp,image/svg+xml"
                hint="PNG, JPG, WEBP, or SVG up to 2MB."
                onChangeFile={(file) => {
                  setImageFile(file);
                  setRemoveImage(false);
                }}
                onRemove={() => {
                  setImageFile(null);
                  setRemoveImage(true);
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
              {category ? "Save Changes" : "Create Category"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
