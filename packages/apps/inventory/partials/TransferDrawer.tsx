import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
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
  Textarea,
  toast,
} from "xanos/ui";
import {
  cancelStockTransfer,
  createStockTransfer,
  dispatchStockTransfer,
  receiveStockTransfer,
} from "../lib/inventoryData";
import {
  formatDateTime,
  formatQty,
  matchesVariantSearch,
  TRANSFER_STATUS_META,
  type BranchOption,
  type InventoryStockRow,
  type StockTransferItemRow,
  type StockTransferRow,
  type TrackedVariantMeta,
} from "../lib/inventoryUtils";

type DraftLine = {
  productId: number;
  variantId: number;
  quantity: string;
};

export function TransferDrawer({
  open,
  orgId,
  userId,
  defaultFromBranchId,
  branches,
  variants,
  stocks,
  transfer,
  transferItems,
  canTransfer,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  orgId: number;
  userId: number;
  defaultFromBranchId: number;
  branches: readonly BranchOption[];
  variants: readonly TrackedVariantMeta[];
  stocks: readonly InventoryStockRow[];
  transfer: StockTransferRow | null;
  transferItems: readonly StockTransferItemRow[];
  canTransfer: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [fromBranchId, setFromBranchId] = useState("");
  const [toBranchId, setToBranchId] = useState("");
  const [note, setNote] = useState("");
  const [itemSearch, setItemSearch] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const branchMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b])),
    [branches],
  );
  const variantMap = useMemo(
    () => new Map(variants.map((v) => [v.variantId, v])),
    [variants],
  );

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;

    setError(null);
    setItemSearch("");
    if (transfer) {
      setFromBranchId(String(transfer.fromBranchId));
      setToBranchId(String(transfer.toBranchId));
      setNote(transfer.note ?? "");
      setLines([]);
    } else {
      const from =
        branches.find((b) => b.id === defaultFromBranchId)?.id ??
        branches[0]?.id ??
        0;
      const to = branches.find((b) => b.id !== from)?.id ?? 0;
      setFromBranchId(from ? String(from) : "");
      setToBranchId(to ? String(to) : "");
      setNote("");
      setLines([]);
    }
  }, [open, transfer, branches, defaultFromBranchId]);

  const sourceStockMap = useMemo(() => {
    const map = new Map<number, number>();
    const bId = Number(fromBranchId);
    if (!bId) return map;
    for (const s of stocks) {
      if (s.branchId === bId) {
        map.set(s.variantId, Math.max(0, s.quantity - s.reserved));
      }
    }
    return map;
  }, [stocks, fromBranchId]);

  const availableToAdd = useMemo(() => {
    const used = new Set(lines.map((l) => l.variantId));
    const hasNeedle = itemSearch.trim().length > 0;
    return variants
      .filter((v) => !used.has(v.variantId))
      .filter((v) => {
        if (!hasNeedle) return (sourceStockMap.get(v.variantId) ?? 0) > 0;
        return matchesVariantSearch(v, itemSearch);
      })
      .sort((a, b) => {
        const aAvail = sourceStockMap.get(a.variantId) ?? 0;
        const bAvail = sourceStockMap.get(b.variantId) ?? 0;
        if ((aAvail > 0) !== (bAvail > 0)) return bAvail > 0 ? 1 : -1;
        return b.productId - a.productId;
      })
      .slice(0, 40);
  }, [variants, lines, itemSearch, sourceStockMap]);

  const handleCreate = async (dispatchNow: boolean) => {
    const fId = Number(fromBranchId);
    const tId = Number(toBranchId);
    if (!fId || !tId) {
      setError("Select both source and destination branches.");
      return;
    }
    if (fId === tId) {
      setError("Source and destination branches must be different.");
      return;
    }
    if (lines.length === 0) {
      setError("Add at least one item to transfer.");
      return;
    }

    const parsedItems: { productId: number; variantId: number; quantity: number }[] = [];
    for (const line of lines) {
      const qty = Number(line.quantity);
      const v = variantMap.get(line.variantId);
      if (!Number.isFinite(qty) || qty <= 0) {
        setError(`Enter a positive quantity for ${v?.productName ?? "item"}.`);
        return;
      }
      if (v && !v.allowDecimal && !Number.isInteger(qty)) {
        setError(`${v.productName} requires a whole number quantity.`);
        return;
      }
      parsedItems.push({
        productId: line.productId,
        variantId: line.variantId,
        quantity: qty,
      });
    }

    setBusyAction(dispatchNow ? "dispatch" : "draft");
    setError(null);
    try {
      const created = await createStockTransfer({
        orgId,
        fromBranchId: fId,
        toBranchId: tId,
        note,
        userId,
        items: parsedItems,
        dispatchNow,
      });
      toast.add({
        title: dispatchNow
          ? `${created.transferNumber} dispatched.`
          : `${created.transferNumber} saved as draft.`,
        type: "success",
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create stock transfer.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleStatusAction = async (
    action: "dispatch" | "receive" | "cancel",
  ) => {
    if (!transfer) return;
    setBusyAction(action);
    setError(null);
    try {
      if (action === "dispatch") {
        await dispatchStockTransfer({
          orgId,
          transfer,
          items: transferItems,
          userId,
        });
        toast.add({
          title: `${transfer.transferNumber} dispatched.`,
          type: "success",
        });
      } else if (action === "receive") {
        await receiveStockTransfer({
          orgId,
          transfer,
          items: transferItems,
          userId,
        });
        toast.add({
          title: `${transfer.transferNumber} received in destination branch.`,
          type: "success",
        });
      } else {
        await cancelStockTransfer({
          orgId,
          transfer,
          items: transferItems,
          userId,
        });
        toast.add({
          title: `${transfer.transferNumber} cancelled.`,
          type: "info",
        });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer update failed.");
    } finally {
      setBusyAction(null);
    }
  };

  const busy = busyAction !== null;

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-xl"
      >
        <SheetHeader className="border-b px-4 py-3.5 pr-12 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2 pr-8">
            <SheetTitle>
              {transfer ? transfer.transferNumber : "New Stock Transfer"}
            </SheetTitle>
            {transfer && (
              <Badge variant={TRANSFER_STATUS_META[transfer.status].variant}>
                {TRANSFER_STATUS_META[transfer.status].label}
              </Badge>
            )}
          </div>
          <SheetDescription>
            {transfer
              ? "Review transferred quantities or update dispatch and receiving status."
              : "Move inventory from one branch to another with full audit history."}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
            {error && (
              <Alert variant="destructive">
                <AlertCircleIcon />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {transfer ? (
              <>
                <div className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      From
                    </span>
                    <span className="text-sm font-medium">
                      {branchMap.get(transfer.fromBranchId)?.name ??
                        `Branch #${transfer.fromBranchId}`}
                    </span>
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground" />
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      To
                    </span>
                    <span className="text-sm font-medium">
                      {branchMap.get(transfer.toBranchId)?.name ??
                        `Branch #${transfer.toBranchId}`}
                    </span>
                  </div>
                </div>

                <div className="grid gap-3 rounded-xl border bg-muted/30 p-3.5 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Created: </span>
                    <span className="font-medium">
                      {formatDateTime(transfer.createdAt)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Dispatched: </span>
                    <span className="font-medium">
                      {formatDateTime(transfer.dispatchedAt)}
                    </span>
                  </div>
                  {transfer.receivedAt && (
                    <div>
                      <span className="text-muted-foreground">Received: </span>
                      <span className="font-medium">
                        {formatDateTime(transfer.receivedAt)}
                      </span>
                    </div>
                  )}
                  {transfer.note && (
                    <div className="sm:col-span-2">
                      <span className="text-muted-foreground">Note: </span>
                      <span>{transfer.note}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <Label>Items ({transferItems.length})</Label>
                  <div className="divide-y rounded-xl border bg-card">
                    {transferItems.map((item) => {
                      const v = variantMap.get(item.variantId);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                        >
                          <div className="flex min-w-0 flex-col">
                            <span className="truncate font-medium">
                              {v?.productName ?? `Product #${item.productId}`}
                            </span>
                            <span className="truncate text-xs text-muted-foreground">
                              {v
                                ? v.hasVariants
                                  ? v.variantTitle
                                  : "Single product"
                                : `Variant #${item.variantId}`}
                              {v?.sku ? ` · ${v.sku}` : ""}
                            </span>
                          </div>
                          <Badge variant="secondary" className="font-mono">
                            {formatQty(item.quantity, v?.allowDecimal)}{" "}
                            {v?.unitShortName ?? "pcs"}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label>From Branch (Source)</Label>
                    <Select
                      value={fromBranchId}
                      onValueChange={(v) => setFromBranchId(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {branches.find((b) => String(b.id) === fromBranchId)
                            ?.name ?? "Select source"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {branches.map((b) => (
                          <SelectItem key={b.id} value={String(b.id)}>
                            {b.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label>To Branch (Destination)</Label>
                    <Select
                      value={toBranchId}
                      onValueChange={(v) => setToBranchId(v ?? "")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {branches.find((b) => String(b.id) === toBranchId)
                            ?.name ?? "Select destination"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {branches
                          .filter((b) => String(b.id) !== fromBranchId)
                          .map((b) => (
                            <SelectItem key={b.id} value={String(b.id)}>
                              {b.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Selected Transfer Lines */}
                {lines.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <Label>Transfer Items ({lines.length})</Label>
                    <div className="divide-y border-y">
                      {lines.map((line) => {
                        const v = variantMap.get(line.variantId);
                        const avail = sourceStockMap.get(line.variantId) ?? 0;
                        return (
                          <div
                            key={line.variantId}
                            className="flex items-center justify-between gap-3 py-2.5"
                          >
                            <div className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate text-sm font-medium">
                                {v?.productName}
                                {v?.hasVariants ? ` · ${v.variantTitle}` : ""}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                Available in source:{" "}
                                <span className="font-mono font-medium text-foreground">
                                  {formatQty(avail, v?.allowDecimal)}{" "}
                                  {v?.unitShortName ?? "pcs"}
                                </span>
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <Input
                                type="number"
                                min={v?.allowDecimal ? "0.001" : "1"}
                                step={v?.allowDecimal ? "0.001" : "1"}
                                value={line.quantity}
                                onChange={(e) =>
                                  setLines((prev) =>
                                    prev.map((l) =>
                                      l.variantId === line.variantId
                                        ? { ...l, quantity: e.target.value }
                                        : l,
                                    ),
                                  )
                                }
                                className="h-8 w-20 text-right font-mono text-xs"
                              />
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                onClick={() =>
                                  setLines((prev) =>
                                    prev.filter(
                                      (l) => l.variantId !== line.variantId,
                                    ),
                                  )
                                }
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Add Products Picker */}
                <div className="flex flex-col gap-2">
                  <Label>Add Products to Transfer</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder="Search product, SKU, or barcode..."
                      className="pl-8"
                    />
                  </div>
                  <div className="flex max-h-56 flex-col divide-y overflow-y-auto border-y">
                    {availableToAdd.length === 0 ? (
                      <div className="py-6 text-center text-xs text-muted-foreground">
                        {itemSearch.trim()
                          ? "No matching products found."
                          : "No in-stock items found in source branch. Search to add any tracked item."}
                      </div>
                    ) : (
                      availableToAdd.map((v) => {
                        const avail = sourceStockMap.get(v.variantId) ?? 0;
                        return (
                          <button
                            key={v.variantId}
                            type="button"
                            onClick={() =>
                              setLines((prev) => [
                                ...prev,
                                {
                                  productId: v.productId,
                                  variantId: v.variantId,
                                  quantity: "1",
                                },
                              ])
                            }
                            className="flex items-center justify-between gap-2 py-2.5 text-left transition-colors hover:bg-muted/40"
                          >
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate text-xs font-medium">
                                {v.productName}
                                {v.hasVariants ? ` · ${v.variantTitle}` : ""}
                              </span>
                              <span className="truncate font-mono text-[11px] text-muted-foreground">
                                {v.sku || v.barcode || "No SKU"}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <Badge
                                variant={avail > 0 ? "secondary" : "outline"}
                                className="font-mono text-[11px]"
                              >
                                {formatQty(avail, v.allowDecimal)}{" "}
                                {v.unitShortName}
                              </Badge>
                              <Plus className="size-3.5 text-muted-foreground" />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="trf-note">Note</Label>
                  <Textarea
                    id="trf-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional courier, driver, or transfer remarks..."
                  />
                </div>
              </>
            )}
          </div>
        </ScrollArea>

        <SheetFooter className="flex-row flex-wrap items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
          {transfer ? (
            <>
              <div>
                {canTransfer &&
                  (transfer.status === "draft" ||
                    transfer.status === "in_transit") && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleStatusAction("cancel")}
                      className="text-destructive hover:text-destructive"
                    >
                      {busyAction === "cancel" ? (
                        <Loader2
                          data-icon="inline-start"
                          className="animate-spin"
                        />
                      ) : (
                        <XCircle data-icon="inline-start" />
                      )}
                      Cancel Transfer
                    </Button>
                  )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => onOpenChange(false)}
                >
                  Close
                </Button>
                {canTransfer && transfer.status === "draft" && (
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleStatusAction("dispatch")}
                  >
                    {busyAction === "dispatch" ? (
                      <Loader2
                        data-icon="inline-start"
                        className="animate-spin"
                      />
                    ) : (
                      <Send data-icon="inline-start" />
                    )}
                    Dispatch Now
                  </Button>
                )}
                {canTransfer && transfer.status === "in_transit" && (
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleStatusAction("receive")}
                  >
                    {busyAction === "receive" ? (
                      <Loader2
                        data-icon="inline-start"
                        className="animate-spin"
                      />
                    ) : (
                      <CheckCircle2 data-icon="inline-start" />
                    )}
                    Mark Received
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <span />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleCreate(false)}
                >
                  {busyAction === "draft" && (
                    <Loader2
                      data-icon="inline-start"
                      className="animate-spin"
                    />
                  )}
                  Save Draft
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCreate(true)}
                >
                  {busyAction === "dispatch" ? (
                    <Loader2
                      data-icon="inline-start"
                      className="animate-spin"
                    />
                  ) : (
                    <Send data-icon="inline-start" />
                  )}
                  Create & Dispatch
                </Button>
              </div>
            </>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
