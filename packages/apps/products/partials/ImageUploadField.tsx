import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button, Label } from "xanos/ui";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
]);

export function ImageUploadField({
  label,
  valueUrl,
  file,
  removed,
  maxBytes = 2 * 1024 * 1024,
  accept = "image/jpeg,image/png,image/webp",
  hint,
  onChangeFile,
  onRemove,
  onError,
}: {
  label: string;
  valueUrl: string | null;
  file: File | null;
  removed: boolean;
  maxBytes?: number;
  accept?: string;
  hint?: string;
  onChangeFile: (file: File) => void;
  onRemove: () => void;
  onError: (msg: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const previewUrl = objectUrl ?? (!removed ? valueUrl : null);

  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <div className="flex items-center gap-3">
        <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={label}
              className="size-full object-cover"
            />
          ) : (
            <ImagePlus className="size-5 text-muted-foreground" />
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept={accept}
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = "";
                if (!picked) return;
                if (!ALLOWED_IMAGE_TYPES.has(picked.type)) {
                  onError("Unsupported image format. Use JPG, PNG, or WEBP.");
                  return;
                }
                if (picked.size > maxBytes) {
                  onError(
                    `Image must be under ${Math.round(maxBytes / (1024 * 1024))}MB.`,
                  );
                  return;
                }
                onChangeFile(picked);
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => inputRef.current?.click()}
            >
              {previewUrl ? "Replace image" : "Upload image"}
            </Button>
            {previewUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1 px-2 text-xs text-muted-foreground"
                onClick={onRemove}
              >
                <X className="size-3.5" />
                Remove
              </Button>
            )}
          </div>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
