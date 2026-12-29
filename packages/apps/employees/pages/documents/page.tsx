import { useRef, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { EmployeeDocumentModel } from "../../db";
import { buildEmployeeNameMap } from "../../lib/staffLoader";
import { employeesPermission } from "../../permission";

function isPdfUrl(url: string): boolean {
  return /\.pdf($|\?)/i.test(url);
}

function isImageUrl(url: string): boolean {
  return /\.(jpe?g|png|webp|gif)($|\?)/i.test(url);
}

async function downloadDocument(url: string, title: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Download failed");
    const blob = await res.blob();
    const ext =
      url.match(/\.([a-z0-9]{2,5})($|\?)/i)?.[1]?.toLowerCase() ??
      (blob.type.includes("pdf") ? "pdf" : blob.type.split("/")[1] || "file");
    const safeName =
      (title || "document")
        .trim()
        .replace(/[^a-zA-Z0-9._-]+/g, "_")
        .replace(/^_+|_+$/g, "") || "document";
    const filename = safeName.toLowerCase().endsWith(`.${ext}`)
      ? safeName
      : `${safeName}.${ext}`;

    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
  } catch {
    const a = document.createElement("a");
    a.href = url;
    a.download = title || "document";
    a.rel = "noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

export default function EmployeeDocumentsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canManage = employeesPermission.has("documents");
  const canDelete = employeesPermission.has("delete");

  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    type: string;
    employeeName: string;
    expiresAt: string | null;
    note: string | null;
    url: string;
  } | null>(null);
  const [imgZoom, setImgZoom] = useState(1);
  const [imgPan, setImgPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    origX: number;
    origY: number;
  } | null>(null);

  const state = useSync(async () => {
    if (!orgId) return { docs: [], empMap: new Map<number, string>() };
    const [empMap, docs] = await Promise.all([
      buildEmployeeNameMap(orgId),
      EmployeeDocumentModel.find({
        where: { organization: orgId },
        order: { id: "desc" },
      }),
    ]);
    return { docs, empMap };
  }, [orgId]);

  const docs = state.data?.docs ?? [];
  if (!workspace) return null;

  const isPreviewImage = Boolean(previewDoc?.url && isImageUrl(previewDoc.url));
  const isPreviewPdf = Boolean(previewDoc?.url && isPdfUrl(previewDoc.url));

  const openPreview = (doc: {
    title: string;
    type: string;
    employeeName: string;
    expiresAt: string | null;
    note: string | null;
    url: string;
  }) => {
    setImgZoom(1);
    setImgPan({ x: 0, y: 0 });
    setPreviewDoc(doc);
  };

  const resetImgView = () => {
    setImgZoom(1);
    setImgPan({ x: 0, y: 0 });
  };

  const handleImgPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (imgZoom <= 1 || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: imgPan.x,
      origY: imgPan.y,
    };
  };

  const handleImgPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    setImgPan({
      x: dragStartRef.current.origX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.origY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handleImgPointerUp = () => {
    dragStartRef.current = null;
    setIsDragging(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Employee Documents"
        description="Store contracts, ID cards, offer letters & certificates"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "employees:document",
                  { item: null },
                  {
                    title: "Add Document",
                    onSuccess: () => void state.reload(),
                  },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              Add Document
            </Button>
          )
        }
      />

      {state.isLoading ? (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="w-36 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2, 3].map((idx) => (
                <TableRow key={idx}>
                  <TableCell><Skeleton className="h-3.5 w-36" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-3.5 w-20" /></TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Skeleton className="size-7 rounded-md" />
                      <Skeleton className="size-7 rounded-md" />
                      <Skeleton className="size-7 rounded-md" />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : docs.length === 0 ? (
        <Empty className="rounded-xl border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileText />
            </EmptyMedia>
            <EmptyTitle>No documents yet</EmptyTitle>
            <EmptyDescription>
              Keep employee contracts and IDs organized with expiry tracking.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="w-36 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {docs.map((d: any) => {
                const empName =
                  state.data?.empMap.get(extractRelationId(d.employee)) ??
                  "Employee";
                const url = typeof d.fileUrl === "string" ? d.fileUrl : "";
                return (
                  <TableRow key={d.id}>
                    <TableCell className="text-xs font-medium">
                      {d.title}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {empName}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="text-[10px] capitalize"
                      >
                        {String(d.type).replace(/_/g, " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {d.expiresAt || "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        {url && (
                          <>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              title="Preview"
                              onClick={() =>
                                openPreview({
                                  title: String(d.title ?? "Document"),
                                  type: String(d.type ?? "").replace(/_/g, " "),
                                  employeeName: empName,
                                  expiresAt: d.expiresAt
                                    ? String(d.expiresAt)
                                    : null,
                                  note: d.note ? String(d.note) : null,
                                  url,
                                })
                              }
                            >
                              <Eye className="size-3.5" />
                            </Button>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              title="Download"
                              onClick={() =>
                                void downloadDocument(
                                  url,
                                  String(d.title ?? "document"),
                                )
                              }
                            >
                              <Download className="size-3.5" />
                            </Button>
                          </>
                        )}
                        {canManage && (
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            title="Edit"
                            onClick={() =>
                              Drawer.open(
                                "employees:document",
                                { item: d },
                                {
                                  title: `Edit ${d.title}`,
                                  onSuccess: () => void state.reload(),
                                },
                              )
                            }
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            title="Delete"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              void Confirm.danger({
                                title: `Delete "${d.title}"?`,
                                onConfirm: async () => {
                                  await EmployeeDocumentModel.delete({
                                    where: { id: Number(d.id) },
                                  });
                                  toast.add({
                                    title: "Document deleted.",
                                    type: "success",
                                  });
                                  await state.reload();
                                },
                              })
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Clean Compact Document Preview */}
      <Dialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
      >
        <DialogContent className="flex max-h-[82vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          {/* Minimal Header */}
          <div className="flex shrink-0 items-center gap-3 border-b px-5 py-3.5 pr-12">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <FileText className="size-4" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="truncate text-sm font-semibold leading-tight">
                {previewDoc?.title}
              </DialogTitle>
              <div className="mt-0.5 truncate text-[11px] text-muted-foreground capitalize">
                {previewDoc?.employeeName}
                {previewDoc?.type ? ` · ${previewDoc.type}` : ""}
                {previewDoc?.expiresAt ? ` · Exp ${previewDoc.expiresAt}` : ""}
              </div>
            </div>
          </div>

          {/* Preview Body */}
          <div className="min-h-0 flex-1 overflow-hidden bg-muted/30">
            {isPreviewPdf && previewDoc?.url ? (
              <iframe
                src={`${previewDoc.url}#toolbar=1&view=FitH`}
                title={previewDoc.title}
                className="h-[58vh] w-full border-0 bg-background"
              />
            ) : isPreviewImage && previewDoc?.url ? (
              <div
                onPointerDown={handleImgPointerDown}
                onPointerMove={handleImgPointerMove}
                onPointerUp={handleImgPointerUp}
                onPointerCancel={handleImgPointerUp}
                className={[
                  "flex h-full min-h-[320px] items-center justify-center p-4 select-none",
                  imgZoom > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "",
                ].join(" ")}
              >
                <img
                  src={previewDoc.url}
                  alt={previewDoc.title}
                  draggable={false}
                  style={{
                    transform: `translate(${imgPan.x}px, ${imgPan.y}px) scale(${imgZoom})`,
                  }}
                  className={[
                    "max-h-[58vh] max-w-full rounded-md object-contain",
                    isDragging ? "" : "transition-transform duration-150",
                  ].join(" ")}
                />
              </div>
            ) : (
              <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 p-6 text-center">
                <FileText className="size-8 text-muted-foreground" />
                <div className="text-xs text-muted-foreground">
                  Preview is not available for this file format.
                </div>
              </div>
            )}
          </div>

          {/* Clean Footer */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-t bg-card px-5 py-3">
            <div className="flex min-w-0 items-center gap-2">
              {isPreviewImage ? (
                <div className="flex items-center gap-0.5 rounded-md border bg-background p-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    title="Zoom out"
                    onClick={() =>
                      setImgZoom((z) => {
                        const next = Math.max(0.5, +(z - 0.25).toFixed(2));
                        if (next <= 1) setImgPan({ x: 0, y: 0 });
                        return next;
                      })
                    }
                  >
                    <Minus className="size-3" />
                  </Button>
                  <span className="min-w-10 text-center font-mono text-[10px] font-medium tabular-nums">
                    {Math.round(imgZoom * 100)}%
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    title="Zoom in"
                    onClick={() =>
                      setImgZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))
                    }
                  >
                    <Plus className="size-3" />
                  </Button>
                  {(imgZoom !== 1 || imgPan.x !== 0 || imgPan.y !== 0) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      title="Reset zoom"
                      onClick={resetImgView}
                    >
                      <RotateCcw className="size-3" />
                    </Button>
                  )}
                </div>
              ) : (
                <span className="truncate text-[11px] text-muted-foreground">
                  {previewDoc?.note || ""}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setPreviewDoc(null)}
              >
                Close
              </Button>
              {previewDoc?.url && (
                <Button
                  type="button"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={() =>
                    void downloadDocument(previewDoc.url, previewDoc.title)
                  }
                >
                  <Download className="size-3.5" />
                  Download
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
