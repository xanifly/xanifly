import { useEffect, useMemo, useState } from "react";
import {
  Barcode,
  Minus,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  ScrollArea,
  SectionPageHeader,
  Skeleton,
  Switch,
} from "xanos/ui";
import { ProductModel, ProductVariantModel } from "@xanos/products/db";
import { encodeCode128B } from "../../lib/code128";
import {
  DEFAULT_INVENTORY_SETTINGS,
  getInventorySettings,
} from "../../lib/inventorySettings";

type LabelSize = "sm" | "md" | "lg";

type CatalogVariant = {
  variantId: number;
  productId: number;
  productName: string;
  variantTitle: string;
  hasVariants: boolean;
  sku: string | null;
  barcode: string | null;
  code: string;
  sellingPrice: number;
};

type QueueItem = {
  variant: CatalogVariant;
  qty: number;
};

const LABEL_SIZES: Record<
  LabelSize,
  { label: string; widthClass: string; barHeight: number; printW: string; printH: string }
> = {
  sm: {
    label: "Small (38×25mm)",
    widthClass: "w-[170px]",
    barHeight: 30,
    printW: "38mm",
    printH: "25mm",
  },
  md: {
    label: "Medium (50×30mm)",
    widthClass: "w-[210px]",
    barHeight: 38,
    printW: "50mm",
    printH: "30mm",
  },
  lg: {
    label: "Large (70×40mm)",
    widthClass: "w-[260px]",
    barHeight: 46,
    printW: "70mm",
    printH: "40mm",
  },
};

function formatPrice(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function QtyInput({
  value,
  ariaLabel,
  onCommit,
}: {
  value: number;
  ariaLabel: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(String(value));
    }
  }, [value, focused]);

  const commit = (raw: string) => {
    const num = Number(raw);
    if (raw.trim() && Number.isFinite(num) && num > 0) {
      onCommit(num);
    } else {
      setDraft(String(value));
    }
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={ariaLabel}
      value={draft}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const cleaned = e.target.value.replace(/[^\d]/g, "");
        setDraft(cleaned);
        if (cleaned) {
          const num = Number(cleaned);
          if (Number.isFinite(num) && num > 0) {
            onCommit(num);
          }
        }
      }}
      onBlur={() => {
        setFocused(false);
        commit(draft);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        }
      }}
      className="h-6 w-10 bg-transparent p-0 text-center font-mono text-xs leading-6 font-semibold tabular-nums outline-none"
    />
  );
}

function BarcodeSvg({ value, height }: { value: string; height: number }) {
  const data = useMemo(() => encodeCode128B(value), [value]);
  return (
    <svg
      viewBox={`0 0 ${data.totalWidth} ${height}`}
      className="h-auto w-full max-w-full"
      preserveAspectRatio="none"
      style={{ height }}
      aria-label={`Barcode ${value}`}
    >
      <rect x={0} y={0} width={data.totalWidth} height={height} fill="#fff" />
      {data.bars.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={0}
          width={bar.w}
          height={height}
          fill="#000"
        />
      ))}
    </svg>
  );
}

function extractId(val: unknown): number {
  if (typeof val === "number") return val;
  if (val && typeof val === "object" && "id" in val) {
    return Number((val as { id: unknown }).id) || 0;
  }
  return Number(val) || 0;
}

export default function BarcodeLabelsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "USD";
  const orgName = workspace?.org.name ?? "";

  const [search, setSearch] = useState("");
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [size, setSize] = useState<LabelSize>("md");
  const [showStore, setShowStore] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showSku, setShowSku] = useState(true);
  const [preselectedProductId, setPreselectedProductId] = useState<number>(0);

  const labelSettingsState = useSync(
    () =>
      orgId
        ? getInventorySettings(orgId)
        : Promise.resolve(DEFAULT_INVENTORY_SETTINGS),
    [orgId],
  );

  useEffect(() => {
    const s = labelSettingsState.data;
    if (!s) return;
    setSize(s.defaultLabelSize);
    setShowStore(s.labelShowStore);
    setShowPrice(s.labelShowPrice);
    setShowSku(s.labelShowSku);
  }, [labelSettingsState.data]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("product");
    const id = Number(raw);
    if (Number.isFinite(id) && id > 0) {
      setPreselectedProductId(id);
    }
  }, []);

  const catalogState = useSync(async () => {
    if (!orgId) return [] as CatalogVariant[];
    const [products, variants] = await Promise.all([
      ProductModel.find({
        where: { organization: orgId, status: "active" },
        order: { name: "asc" },
      }),
      ProductVariantModel.find({
        where: { organization: orgId, status: "active" },
        order: { sortOrder: "asc", id: "asc" },
      }),
    ]);

    const prodMap = new Map<
      number,
      { name: string; hasVariants: boolean }
    >();
    for (const p of products) {
      prodMap.set(Number(p.id), {
        name: String(p.name ?? ""),
        hasVariants: Boolean(p.hasVariants),
      });
    }

    const list: CatalogVariant[] = [];
    for (const v of variants) {
      const pId = extractId(v.product);
      const prod = prodMap.get(pId);
      if (!prod) continue;
      const barcode =
        typeof v.barcode === "string" && v.barcode.trim()
          ? v.barcode.trim()
          : null;
      const sku =
        typeof v.sku === "string" && v.sku.trim() ? v.sku.trim() : null;
      const code = barcode || sku || `SKU-${String(v.id).padStart(6, "0")}`;
      list.push({
        variantId: Number(v.id),
        productId: pId,
        productName: prod.name,
        variantTitle: String(v.title ?? "Default"),
        hasVariants: prod.hasVariants,
        sku,
        barcode,
        code,
        sellingPrice: Number(v.sellingPrice ?? 0),
      });
    }
    return list;
  }, [orgId]);

  const variants = catalogState.data ?? [];

  useEffect(() => {
    if (!preselectedProductId || variants.length === 0) return;
    const matches = variants.filter((v) => v.productId === preselectedProductId);
    if (matches.length === 0) return;
    setQueue((prev) => {
      const next = [...prev];
      for (const m of matches) {
        if (!next.some((i) => i.variant.variantId === m.variantId)) {
          next.push({ variant: m, qty: 1 });
        }
      }
      return next;
    });
    setPreselectedProductId(0);
  }, [preselectedProductId, variants]);
  const q = search.trim().toLowerCase();
  const filtered = q
    ? variants.filter(
        (v) =>
          v.productName.toLowerCase().includes(q) ||
          v.variantTitle.toLowerCase().includes(q) ||
          (v.sku?.toLowerCase().includes(q) ?? false) ||
          (v.barcode?.toLowerCase().includes(q) ?? false),
      )
    : variants;

  const totalLabels = queue.reduce((sum, item) => sum + item.qty, 0);
  const sizeSpec = LABEL_SIZES[size];

  const addToQueue = (variant: CatalogVariant) => {
    setQueue((prev) => {
      const existing = prev.find((i) => i.variant.variantId === variant.variantId);
      if (existing) {
        return prev.map((i) =>
          i.variant.variantId === variant.variantId
            ? { ...i, qty: i.qty + 1 }
            : i,
        );
      }
      return [...prev, { variant, qty: 1 }];
    });
  };

  const updateQty = (variantId: number, next: number) => {
    if (!Number.isFinite(next) || next <= 0) {
      setQueue((prev) => prev.filter((i) => i.variant.variantId !== variantId));
      return;
    }
    setQueue((prev) =>
      prev.map((i) =>
        i.variant.variantId === variantId
          ? { ...i, qty: Math.min(200, Math.floor(next)) }
          : i,
      ),
    );
  };

  const expandedLabels = useMemo(() => {
    const out: { key: string; variant: CatalogVariant }[] = [];
    for (const item of queue) {
      for (let i = 0; i < item.qty; i++) {
        out.push({ key: `${item.variant.variantId}-${i}`, variant: item.variant });
      }
    }
    return out;
  }, [queue]);

  if (!workspace) return null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden pb-16 md:pb-0">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #xanos-barcode-print-area,
          #xanos-barcode-print-area * {
            visibility: visible !important;
          }
          #xanos-barcode-print-area {
            position: fixed !important;
            inset: 0 !important;
            z-index: 99999 !important;
            background: #fff !important;
            padding: 8mm !important;
            display: flex !important;
            flex-wrap: wrap !important;
            align-content: flex-start !important;
            gap: 4mm !important;
          }
          .xanos-barcode-sticker {
            width: ${sizeSpec.printW} !important;
            min-height: ${sizeSpec.printH} !important;
            border: 0.2mm dashed #cbd5e1 !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      <div className="shrink-0 border-b bg-background px-4 py-3 md:px-5">
        <SectionPageHeader
          title="Barcode Labels"
          description="Generate and print scannable Code 128 barcode stickers for your products"
          actions={
            <div className="flex items-center gap-2">
              {queue.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQueue([])}
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Clear ({totalLabels})
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={totalLabels === 0}
                onClick={() => window.print()}
              >
                <Printer className="mr-1.5 size-3.5" />
                Print {totalLabels > 0 ? `(${totalLabels})` : "Labels"}
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-12">
        {/* Left: Independently scrollable product selector */}
        <div className="flex min-h-0 flex-col overflow-hidden border-b bg-card lg:col-span-5 lg:border-r lg:border-b-0">
          <div className="flex h-14 shrink-0 items-center border-b px-4">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product, SKU or barcode..."
                className="h-9 pr-8 pl-8 text-xs"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            {catalogState.isLoading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <Skeleton key={i} className="h-12 rounded-lg" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                No matching products found.
              </div>
            ) : (
              <div className="divide-y">
                {filtered.map((v) => {
                  const queued = queue.find(
                    (i) => i.variant.variantId === v.variantId,
                  );
                  return (
                    <div
                      key={v.variantId}
                      onClick={() => {
                        if (!queued) addToQueue(v);
                      }}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        queued
                          ? "bg-primary/5"
                          : "cursor-pointer hover:bg-muted/40"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-foreground">
                          {v.productName}
                          {v.hasVariants ? ` · ${v.variantTitle}` : ""}
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                          {v.code} · {formatPrice(v.sellingPrice, currency)}
                        </div>
                      </div>
                      {queued ? (
                        <div
                          className="inline-flex shrink-0 items-center rounded-lg border bg-background p-0.5 shadow-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label={`Decrease ${v.productName} labels`}
                            onClick={() =>
                              updateQty(v.variantId, queued.qty - 1)
                            }
                            className="inline-flex size-6 items-center justify-center rounded-md hover:bg-muted"
                          >
                            <Minus className="size-3" />
                          </button>
                          <QtyInput
                            value={queued.qty}
                            ariaLabel={`${v.productName} label count`}
                            onCommit={(num) => updateQty(v.variantId, num)}
                          />
                          <button
                            type="button"
                            aria-label={`Increase ${v.productName} labels`}
                            onClick={() =>
                              updateQty(v.variantId, queued.qty + 1)
                            }
                            className="inline-flex size-6 items-center justify-center rounded-md hover:bg-muted"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Add ${v.productName}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            addToQueue(v);
                          }}
                          className="flex size-7 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Right: Settings & Independently scrollable Sticker Preview */}
        <div className="flex min-h-0 flex-col overflow-hidden bg-muted/15 lg:col-span-7">
          <div className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-2 md:px-5">
            <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-0.5">
              {(Object.keys(LABEL_SIZES) as LabelSize[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSize(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    size === key
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {LABEL_SIZES[key].label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex cursor-pointer items-center gap-1.5">
                <Switch checked={showStore} onCheckedChange={setShowStore} />
                <span>Store</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <Switch checked={showPrice} onCheckedChange={setShowPrice} />
                <span>Price</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <Switch checked={showSku} onCheckedChange={setShowSku} />
                <span>Code</span>
              </label>
            </div>
          </div>

          {queue.length === 0 ? (
            <Empty className="flex-1 rounded-none border-0 bg-transparent py-16">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Barcode />
                </EmptyMedia>
                <EmptyTitle>No labels queued</EmptyTitle>
                <EmptyDescription>
                  Click any product on the left to add scannable barcode labels
                  to the print sheet.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ScrollArea className="min-h-0 flex-1 print:hidden">
              <div className="flex flex-wrap gap-3.5 p-4 md:p-5">
                {queue.map(({ variant, qty }) => (
                  <div
                    key={variant.variantId}
                    className={`relative flex flex-col items-center justify-center gap-1 rounded-lg border bg-white px-2.5 py-2 text-center text-black shadow-xs ${sizeSpec.widthClass}`}
                  >
                    <span className="absolute -top-2 -right-2 rounded-full bg-primary px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-foreground shadow-sm">
                      ×{qty}
                    </span>
                    {showStore && orgName && (
                      <div className="w-full truncate text-[9px] font-semibold tracking-wide text-neutral-600 uppercase">
                        {orgName}
                      </div>
                    )}
                    <div className="line-clamp-1 w-full text-[11px] font-semibold leading-tight text-black">
                      {variant.productName}
                      {variant.hasVariants ? ` (${variant.variantTitle})` : ""}
                    </div>
                    <div className="w-full py-0.5">
                      <BarcodeSvg
                        value={variant.code}
                        height={sizeSpec.barHeight}
                      />
                    </div>
                    <div className="flex w-full items-center justify-between gap-2 font-mono text-[10px] leading-none text-black">
                      {showSku ? (
                        <span className="truncate">{variant.code}</span>
                      ) : (
                        <span />
                      )}
                      {showPrice && (
                        <span className="shrink-0 font-bold">
                          {formatPrice(variant.sellingPrice, currency)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>

      {/* Hidden on screen; expanded for actual printing */}
      {expandedLabels.length > 0 && (
        <div
          id="xanos-barcode-print-area"
          className="hidden flex-wrap gap-3 print:flex"
        >
          {expandedLabels.map(({ key, variant }) => (
            <div
              key={key}
              className={`xanos-barcode-sticker flex flex-col items-center justify-center gap-1 rounded-lg border bg-white px-2.5 py-2 text-center text-black ${sizeSpec.widthClass}`}
            >
              {showStore && orgName && (
                <div className="w-full truncate text-[9px] font-semibold tracking-wide text-neutral-600 uppercase">
                  {orgName}
                </div>
              )}
              <div className="line-clamp-1 w-full text-[11px] font-semibold leading-tight text-black">
                {variant.productName}
                {variant.hasVariants ? ` (${variant.variantTitle})` : ""}
              </div>
              <div className="w-full py-0.5">
                <BarcodeSvg value={variant.code} height={sizeSpec.barHeight} />
              </div>
              <div className="flex w-full items-center justify-between gap-2 font-mono text-[10px] leading-none text-black">
                {showSku ? (
                  <span className="truncate">{variant.code}</span>
                ) : (
                  <span />
                )}
                {showPrice && (
                  <span className="shrink-0 font-bold">
                    {formatPrice(variant.sellingPrice, currency)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
