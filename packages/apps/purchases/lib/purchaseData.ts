import { extractRelationId } from "xanos";
import { Finance } from "@xanos/finance/ledger";
import {
  InventoryMovementModel,
  InventoryStockModel,
} from "@xanos/inventory/db";
import { ProductModel, ProductVariantModel } from "@xanos/products/db";
import { SupplierLedgerModel, SupplierModel } from "@xanos/suppliers/db";
import {
  PurchaseItemModel,
  PurchaseModel,
  type PurchasePaymentStatus,
  type PurchaseStatus,
} from "../db";
import {
  generatePoNumber,
  type PurchaseItemRow,
  type PurchaseRow,
} from "./purchaseUtils";

export type PurchaseMetaSupplier = { id: number; name: string; phone: string | null };
export type PurchaseMetaVariant = {
  variantId: number;
  productId: number;
  productName: string;
  variantTitle: string;
  sku: string | null;
  costPrice: number;
};

export type PurchaseMetaBundle = {
  suppliers: PurchaseMetaSupplier[];
  variants: PurchaseMetaVariant[];
};

export const EMPTY_PURCHASE_META: PurchaseMetaBundle = {
  suppliers: [],
  variants: [],
};

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function mapPurchase(raw: any): PurchaseRow {
  const supId = extractRelationId(raw.supplier);
  return {
    id: Number(raw.id),
    orgId: extractRelationId(raw.organization),
    branchId: extractRelationId(raw.branch),
    supplierId: supId > 0 ? supId : null,
    poNumber: String(raw.poNumber ?? ""),
    supplierName: String(raw.supplierName ?? "Unknown Supplier"),
    subtotal: Number(raw.subtotal ?? 0),
    discountAmount: Number(raw.discountAmount ?? 0),
    shippingCost: Number(raw.shippingCost ?? 0),
    totalAmount: Number(raw.totalAmount ?? 0),
    paidAmount: Number(raw.paidAmount ?? 0),
    dueAmount: Number(raw.dueAmount ?? 0),
    paymentStatus: (raw.paymentStatus === "paid" || raw.paymentStatus === "partial"
      ? raw.paymentStatus
      : "unpaid") as PurchasePaymentStatus,
    status: (raw.status === "draft" ||
    raw.status === "received" ||
    raw.status === "cancelled"
      ? raw.status
      : "ordered") as PurchaseStatus,
    expectedDate: raw.expectedDate ? String(raw.expectedDate) : null,
    receivedAt: raw.receivedAt ? String(raw.receivedAt) : null,
    note: typeof raw.note === "string" ? raw.note : null,
    createdAt: String(raw.createdAt ?? ""),
  };
}

function mapItem(raw: any): PurchaseItemRow {
  const pId = extractRelationId(raw.product);
  const vId = extractRelationId(raw.variant);
  return {
    id: Number(raw.id),
    purchaseId: extractRelationId(raw.purchase),
    productId: pId > 0 ? pId : null,
    variantId: vId > 0 ? vId : null,
    productName: String(raw.productName ?? ""),
    variantTitle: String(raw.variantTitle ?? "Default"),
    sku: typeof raw.sku === "string" ? raw.sku : null,
    quantity: Number(raw.quantity ?? 0),
    unitCost: Number(raw.unitCost ?? 0),
    lineTotal: Number(raw.lineTotal ?? 0),
  };
}

export async function fetchPurchaseMeta(
  orgId: number,
): Promise<PurchaseMetaBundle> {
  if (!orgId) return EMPTY_PURCHASE_META;
  const [suppliersRaw, productsRaw, variantsRaw] = await Promise.all([
    SupplierModel.find({
      where: { organization: orgId },
      select: { id: true, name: true, phone: true },
      order: { name: "asc" },
      cache: true,
    }),
    ProductModel.find({
      where: { organization: orgId, status: "active" },
      select: { id: true, name: true },
      order: { name: "asc" },
      cache: true,
    }),
    ProductVariantModel.find({
      where: { organization: orgId, status: "active" },
      order: { sortOrder: "asc", id: "asc" },
      cache: true,
    }),
  ]);

  const prodMap = new Map<number, string>();
  for (const p of productsRaw) prodMap.set(Number(p.id), String(p.name ?? ""));

  const variants: PurchaseMetaVariant[] = [];
  for (const v of variantsRaw) {
    const pId = extractRelationId(v.product);
    const pName = prodMap.get(pId);
    if (!pName) continue;
    variants.push({
      variantId: Number(v.id),
      productId: pId,
      productName: pName,
      variantTitle: String(v.title ?? "Default"),
      sku: typeof v.sku === "string" ? v.sku : null,
      costPrice: Number(v.costPrice ?? 0),
    });
  }

  return {
    suppliers: suppliersRaw.map((s: any) => ({
      id: Number(s.id),
      name: String(s.name ?? ""),
      phone: typeof s.phone === "string" ? s.phone : null,
    })),
    variants,
  };
}

export async function fetchPurchases(params: {
  orgId: number;
  branchId?: number | null;
  status?: PurchaseStatus | "all";
  from?: string;
  to?: string;
}): Promise<PurchaseRow[]> {
  if (!params.orgId) return [];
  const where: Record<string, any> = { organization: params.orgId };
  if (params.branchId) where.branch = params.branchId;
  if (params.status && params.status !== "all") where.status = params.status;
  if (params.from && params.to) {
    where.createdAt = {
      gte: `${params.from} 00:00:00`,
      lte: `${params.to} 23:59:59`,
    };
  }
  const rows = await PurchaseModel.find({
    where,
    order: { id: "desc" },
  });
  return rows.map(mapPurchase);
}

export async function fetchPurchaseItems(
  purchaseId: number,
): Promise<PurchaseItemRow[]> {
  if (!purchaseId) return [];
  const rows = await PurchaseItemModel.find({
    where: { purchase: purchaseId },
    order: { id: "asc" },
  });
  return rows.map(mapItem);
}

export async function createPurchaseOrder(payload: {
  orgId: number;
  branchId: number;
  supplierId: number | null;
  supplierName: string;
  lines: {
    variant: PurchaseMetaVariant;
    quantity: number;
    unitCost: number;
  }[];
  discountAmount: number;
  shippingCost: number;
  paidAmount: number;
  status: PurchaseStatus;
  expectedDate?: string | null;
  note?: string | null;
  userId: number;
}): Promise<PurchaseRow> {
  if (payload.lines.length === 0) {
    throw new Error("Add at least one product line item.");
  }

  const subtotal = round2(
    payload.lines.reduce((s, l) => s + l.quantity * l.unitCost, 0),
  );
  const discount = round2(Math.max(0, payload.discountAmount));
  const shipping = round2(Math.max(0, payload.shippingCost));
  const totalAmount = round2(Math.max(0, subtotal - discount + shipping));
  const paidAmount = round2(Math.min(totalAmount, Math.max(0, payload.paidAmount)));
  const dueAmount = round2(Math.max(0, totalAmount - paidAmount));
  const paymentStatus: PurchasePaymentStatus =
    dueAmount <= 0 ? "paid" : paidAmount > 0 ? "partial" : "unpaid";

  const created = await PurchaseModel.create({
    data: {
      organization: payload.orgId,
      branch: payload.branchId,
      supplier: payload.supplierId,
      poNumber: generatePoNumber(),
      supplierName: payload.supplierName.trim() || "Unknown Supplier",
      subtotal,
      discountAmount: discount,
      shippingCost: shipping,
      totalAmount,
      paidAmount,
      dueAmount,
      paymentStatus,
      status: payload.status === "received" ? "ordered" : payload.status,
      expectedDate: payload.expectedDate ? new Date(payload.expectedDate) : null,
      note: payload.note?.trim() || null,
      createdBy: payload.userId || null,
    },
  });

  const poId = Number((created as any)?.id ?? (created as any)?.insertId ?? 0);
  for (const line of payload.lines) {
    await PurchaseItemModel.create({
      data: {
        organization: payload.orgId,
        purchase: poId,
        product: line.variant.productId,
        variant: line.variant.variantId,
        productName: line.variant.productName,
        variantTitle: line.variant.variantTitle,
        sku: line.variant.sku,
        quantity: line.quantity,
        unitCost: round2(line.unitCost),
        lineTotal: round2(line.quantity * line.unitCost),
      },
    });
  }

  const fresh = await PurchaseModel.findById(poId);
  let row = mapPurchase(fresh);

  // If user chose "received" on creation, run full receive side effects!
  if (payload.status === "received") {
    row = await receivePurchaseOrder(row, payload.userId);
  }

  if (row.paidAmount > 0) {
    await Finance.recordOut({
      orgId: row.orgId,
      branchId: row.branchId,
      sourceApp: "purchases",
      sourceId: row.id,
      sourceRef: row.poNumber,
      amount: row.paidAmount,
      note: `Purchase payment (${row.poNumber})`,
      userId: payload.userId,
    }).catch(() => {});
  }

  return row;
}

/**
 * Mark a PO as received:
 * 1) Increases branch inventory stock & logs InventoryMovement
 * 2) Adds purchase bill + payment entries to SupplierLedger & updates Supplier payableBalance
 */
export async function receivePurchaseOrder(
  purchase: PurchaseRow,
  userId: number,
): Promise<PurchaseRow> {
  if (purchase.status === "received") return purchase;
  if (purchase.status === "cancelled") {
    throw new Error("Cancelled purchase orders cannot be received.");
  }

  const items = await fetchPurchaseItems(purchase.id);
  for (const item of items) {
    if (!item.productId || !item.variantId || item.quantity <= 0) continue;
    try {
      const existing = await InventoryStockModel.findOne({
        where: {
          organization: purchase.orgId,
          branch: purchase.branchId,
          variant: item.variantId,
        },
      });
      const prevQty = Number(existing?.quantity ?? 0);
      const nextQty = Number((prevQty + item.quantity).toFixed(3));
      if (existing?.id) {
        await InventoryStockModel.update({
          where: { id: Number(existing.id) },
          data: { quantity: nextQty },
        });
      } else {
        await InventoryStockModel.create({
          data: {
            organization: purchase.orgId,
            branch: purchase.branchId,
            product: item.productId,
            variant: item.variantId,
            quantity: nextQty,
            reservedQuantity: 0,
          },
        });
      }
      await InventoryMovementModel.create({
        data: {
          organization: purchase.orgId,
          branch: purchase.branchId,
          product: item.productId,
          variant: item.variantId,
          type: "stock_in",
          quantityChange: item.quantity,
          previousQuantity: prevQty,
          newQuantity: nextQty,
          unitCost: item.unitCost,
          referenceType: "purchase",
          referenceId: purchase.id,
          note: `Received ${purchase.poNumber}`,
          createdBy: userId || null,
        },
      });
    } catch {
      // Keep receiving resilient if variant was removed
    }
  }

  // Sync supplier payable ledger
  if (purchase.supplierId && purchase.dueAmount > 0) {
    try {
      const sup = await SupplierModel.findById(purchase.supplierId);
      if (sup) {
        const curDue = Number(sup.payableBalance ?? 0);
        const nextDue = round2(curDue + purchase.dueAmount);
        await SupplierModel.update({
          where: { id: purchase.supplierId },
          data: { payableBalance: nextDue },
        });
        await SupplierLedgerModel.create({
          data: {
            organization: purchase.orgId,
            branch: purchase.branchId,
            supplier: purchase.supplierId,
            type: "purchase_bill",
            amount: purchase.dueAmount,
            balanceAfter: nextDue,
            reference: purchase.poNumber,
            note: `Purchase order received (${purchase.poNumber})`,
            createdBy: userId || null,
          },
        });
      }
    } catch {
      // Ignore if supplier ledger column differs
    }
  }

  await PurchaseModel.update({
    where: { id: purchase.id },
    data: { status: "received", receivedAt: new Date() },
  });
  const fresh = await PurchaseModel.findById(purchase.id);
  return mapPurchase(fresh);
}
