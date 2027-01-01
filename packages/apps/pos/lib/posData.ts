import { extractRelationId } from "xanos";
import { UserModel } from "xanos/db";
import { CustomerLedgerModel, CustomerModel } from "@xanos/customers/db";
import { Finance } from "@xanos/finance/ledger";
import {
  InventoryMovementModel,
  InventoryStockModel,
} from "@xanos/inventory/db";
import { WarrantyModel } from "@xanos/warranty/db";
import { computeWarrantyExpiry, getTodayYmd } from "@xanos/warranty/utils";
import { OrderItemModel, OrderItemSerialModel, OrderModel } from "@xanos/orders/db";
import {
  ProductCategoryModel,
  ProductModel,
  ProductUnitModel,
  ProductVariantModel,
} from "@xanos/products/db";
import {
  PosShiftModel,
  type PosDiscountType,
  type PosPaymentEntry,
  type PosPaymentMethod,
} from "../db";
import {
  generateReceiptNumber,
  generateShiftNumber,
  mapSaleItemRow,
  mapSaleRow,
  mapShiftRow,
  unwrapMutationRow,
  type PosCartLine,
  type PosCatalogItem,
  type PosCustomerOption,
  type PosSaleItemRow,
  type PosSaleRow,
  type PosShiftRow,
} from "./posUtils";

export type PosCatalogBundle = {
  items: PosCatalogItem[];
  categories: { id: number; name: string; image: string | null }[];
  customers: PosCustomerOption[];
  activeShift: PosShiftRow | null;
  users: { id: number; name: string }[];
};

export const EMPTY_POS_CATALOG: PosCatalogBundle = {
  items: [],
  categories: [],
  customers: [],
  activeShift: null,
  users: [],
};

export async function fetchPosCatalog(
  orgId: number,
  branchId: number,
): Promise<PosCatalogBundle> {
  if (!orgId || !branchId) return EMPTY_POS_CATALOG;

  const [
    productsRaw,
    variantsRaw,
    catsRaw,
    unitsRaw,
    stocksRaw,
    customersRaw,
    openShiftsRaw,
    usersRaw,
  ] = await Promise.all([
    ProductModel.find({
      where: { organization: orgId, status: "active" },
      order: { name: "asc" },
    }),
    ProductVariantModel.find({
      where: { organization: orgId, status: "active" },
      order: { sortOrder: "asc", id: "asc" },
    }),
    ProductCategoryModel.find({
      where: { organization: orgId, status: "active" },
      order: { name: "asc" },
    }),
    ProductUnitModel.find({
      where: { organization: orgId },
    }),
    InventoryStockModel.find({
      where: { organization: orgId, branch: branchId },
    }),
    CustomerModel.find({
      where: { organization: orgId },
      order: { name: "asc" },
    }),
    PosShiftModel.find({
      where: { organization: orgId, branch: branchId, status: "open" },
      order: { id: "desc" },
      limit: 1,
    }),
    UserModel.find({
      select: { id: true, name: true },
      order: { id: "asc" },
    }),
  ]);

  const catMap = new Map<number, string>();
  for (const c of catsRaw) {
    catMap.set(Number(c.id), String(c.name ?? ""));
  }

  const unitMap = new Map<number, { shortName: string; allowDecimal: boolean }>();
  for (const u of unitsRaw) {
    unitMap.set(Number(u.id), {
      shortName: String(u.shortName ?? "pcs"),
      allowDecimal: Boolean(u.allowDecimal),
    });
  }

  const stockMap = new Map<number, { available: number; reorderPoint: number }>();
  for (const s of stocksRaw) {
    const vId = extractRelationId(s.variant);
    if (!vId) continue;
    const qty = Number(s.quantity ?? 0);
    const reserved = Number(s.reserved ?? 0);
    stockMap.set(vId, {
      available: Math.max(0, Number((qty - reserved).toFixed(3))),
      reorderPoint: Number(s.reorderPoint ?? 5),
    });
  }

  const productMap = new Map<
    number,
    {
      name: string;
      hasVariants: boolean;
      productType: "physical" | "digital" | "service";
      trackInventory: boolean;
      categoryId: number | null;
      unitId: number | null;
      taxRate: number;
      thumbnail: string | null;
    }
  >();

  for (const p of productsRaw) {
    const cId = p.category ? extractRelationId(p.category) : 0;
    const uId = p.unit ? extractRelationId(p.unit) : 0;
    productMap.set(Number(p.id), {
      name: String(p.name ?? ""),
      hasVariants: Boolean(p.hasVariants),
      productType:
        p.productType === "digital" || p.productType === "service"
          ? p.productType
          : "physical",
      trackInventory:
        p.trackInventory === undefined ? true : Boolean(p.trackInventory),
      categoryId: cId > 0 ? cId : null,
      unitId: uId > 0 ? uId : null,
      taxRate: Number(p.taxRate ?? 0),
      thumbnail: typeof p.thumbnail === "string" ? p.thumbnail : null,
    });
  }

  const items: PosCatalogItem[] = [];
  for (const v of variantsRaw) {
    const pId = extractRelationId(v.product);
    const prod = productMap.get(pId);
    if (!prod) continue;
    const unitInfo = prod.unitId ? unitMap.get(prod.unitId) : undefined;
    const stockInfo = stockMap.get(Number(v.id));
    items.push({
      productId: pId,
      variantId: Number(v.id),
      productName: prod.name,
      variantTitle: String(v.title ?? "Default"),
      hasVariants: prod.hasVariants,
      productType: prod.productType,
      trackInventory: prod.trackInventory && prod.productType !== "service",
      categoryId: prod.categoryId,
      categoryName: prod.categoryId ? (catMap.get(prod.categoryId) ?? null) : null,
      unitShortName: unitInfo?.shortName ?? "pcs",
      allowDecimal: unitInfo?.allowDecimal ?? false,
      sku: v.sku ? String(v.sku) : null,
      barcode: v.barcode ? String(v.barcode) : null,
      thumbnail:
        typeof v.image === "string" && v.image ? v.image : prod.thumbnail,
      sellingPrice: Number(v.sellingPrice ?? 0),
      regularPrice:
        v.regularPrice !== null && v.regularPrice !== undefined
          ? Number(v.regularPrice)
          : null,
      costPrice: Number(v.costPrice ?? 0),
      taxRate: prod.taxRate,
      availableStock: stockInfo?.available ?? 0,
      reorderPoint: stockInfo?.reorderPoint ?? 5,
    });
  }

  // Compute total sold qty per variant so most-selling items float to the top
  const soldByVariant = new Map<number, number>();
  try {
    const soldRows = await OrderItemModel.find({
      where: { organization: orgId },
      select: { variant: true, quantity: true },
      limit: { take: 5000, skip: 0 },
    });
    for (const r of soldRows ?? []) {
      const vId = extractRelationId((r as any).variant);
      if (vId > 0) {
        soldByVariant.set(
          vId,
          (soldByVariant.get(vId) ?? 0) + Number((r as any).quantity ?? 0),
        );
      }
    }
  } catch {
    // Non-blocking: fall back to natural order if order items query fails
  }

  // Sort: in-stock/service FIRST -> highest sold qty DESC -> product name ASC -> out-of-stock LAST
  items.sort((a, b) => {
    const aOut = a.trackInventory && a.availableStock <= 0 ? 1 : 0;
    const bOut = b.trackInventory && b.availableStock <= 0 ? 1 : 0;
    if (aOut !== bOut) return aOut - bOut;

    const aSold = soldByVariant.get(a.variantId) ?? 0;
    const bSold = soldByVariant.get(b.variantId) ?? 0;
    if (aSold !== bSold) return bSold - aSold;

    return a.productName.localeCompare(b.productName);
  });

  const customers: PosCustomerOption[] = customersRaw.map((c) => ({
    id: Number(c.id),
    name: String(c.name ?? ""),
    phone: c.phone ? String(c.phone) : null,
    code: c.code ? String(c.code) : null,
    customerType:
      c.customerType === "wholesale" || c.customerType === "vip"
        ? c.customerType
        : "retail",
    dueBalance: Number(c.dueBalance ?? 0),
    creditLimit: Number(c.creditLimit ?? 0),
    loyaltyPoints: Number(c.loyaltyPoints ?? 0),
    status:
      c.status === "blocked" || c.status === "inactive"
        ? c.status
        : "active",
  }));

  // Sort categories: most-selling (most used) FIRST -> most products -> name ASC
  const soldByCategory = new Map<number, number>();
  const countByCategory = new Map<number, number>();
  for (const it of items) {
    if (!it.categoryId) continue;
    countByCategory.set(it.categoryId, (countByCategory.get(it.categoryId) ?? 0) + 1);
    soldByCategory.set(
      it.categoryId,
      (soldByCategory.get(it.categoryId) ?? 0) + (soldByVariant.get(it.variantId) ?? 0),
    );
  }
  const sortedCategories = catsRaw
    .map((c) => ({
      id: Number(c.id),
      name: String(c.name ?? ""),
      image: typeof c.image === "string" && c.image.trim() ? c.image : null,
    }))
    .sort((a, b) => {
      const aSold = soldByCategory.get(a.id) ?? 0;
      const bSold = soldByCategory.get(b.id) ?? 0;
      if (aSold !== bSold) return bSold - aSold;
      const aCnt = countByCategory.get(a.id) ?? 0;
      const bCnt = countByCategory.get(b.id) ?? 0;
      if (aCnt !== bCnt) return bCnt - aCnt;
      return a.name.localeCompare(b.name);
    });

  return {
    items,
    categories: sortedCategories,
    customers,
    activeShift: openShiftsRaw[0] ? mapShiftRow(openShiftsRaw[0]) : null,
    users: usersRaw.map((u) => ({
      id: Number(u.id),
      name: String(u.name ?? "User"),
    })),
  };
}

export async function openPosShift({
  orgId,
  branchId,
  userId,
  openingCash,
  note,
}: {
  orgId: number;
  branchId: number;
  userId: number;
  openingCash: number;
  note?: string;
}): Promise<PosShiftRow> {
  const safeOpening = Math.max(0, Number(openingCash.toFixed(2)));
  const created = await PosShiftModel.create({
    data: {
      organization: orgId,
      branch: branchId,
      shiftNumber: generateShiftNumber(),
      status: "open",
      openingCash: safeOpening,
      expectedCash: safeOpening,
      note: note?.trim() || null,
      openedBy: userId || null,
    },
  });
  const id = Number(unwrapMutationRow(created)?.id ?? 0);
  const fresh = id ? await PosShiftModel.findById(id) : null;
  return mapShiftRow(fresh ?? created);
}

export async function closePosShift({
  shift,
  userId,
  countedCash,
  note,
}: {
  shift: PosShiftRow;
  userId: number;
  countedCash: number;
  note?: string;
}): Promise<PosShiftRow> {
  const safeCounted = Math.max(0, Number(countedCash.toFixed(2)));
  const variance = Number((safeCounted - shift.expectedCash).toFixed(2));
  await PosShiftModel.update({
    where: { id: shift.id },
    data: {
      status: "closed",
      countedCash: safeCounted,
      cashVariance: variance,
      note: note?.trim() || shift.note || null,
      closedBy: userId || null,
      closedAt: new Date(),
    },
  });
  const fresh = await PosShiftModel.findById(shift.id);
  return mapShiftRow(fresh ?? { ...shift, status: "closed", countedCash: safeCounted, cashVariance: variance });
}

export async function fetchPosShifts(
  orgId: number,
  branchId?: number,
): Promise<PosShiftRow[]> {
  if (!orgId) return [];
  const where: Record<string, any> = { organization: orgId };
  if (branchId) where.branch = branchId;
  const rows = await PosShiftModel.find({
    where,
    order: { id: "desc" },
    limit: 50,
  });
  return rows.map(mapShiftRow);
}

export async function completePosSale({
  orgId,
  branchId,
  shiftId,
  userId,
  customer,
  cart,
  subtotal,
  discountType: _discountType,
  discountValue: _discountValue,
  discountAmount,
  taxAmount,
  grandTotal,
  paidAmount,
  dueAmount,
  changeAmount,
  paymentMethod,
  financeAccountId,
  payments,
  note,
}: {
  orgId: number;
  branchId: number;
  shiftId: number | null;
  userId: number;
  customer: PosCustomerOption | null;
  cart: readonly PosCartLine[];
  subtotal: number;
  discountType: PosDiscountType;
  discountValue: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  changeAmount: number;
  paymentMethod: PosPaymentMethod;
  financeAccountId?: number | null;
  payments: readonly PosPaymentEntry[];
  note?: string;
}): Promise<{ sale: PosSaleRow; items: PosSaleItemRow[] }> {
  if (cart.length === 0) {
    throw new Error("Add at least one item to the cart before checking out.");
  }

  const receiptNumber = generateReceiptNumber();
  const totalQty = cart.reduce((sum, l) => sum + l.quantity, 0);
  const netPaid = Math.max(
    0,
    Math.min(grandTotal, Number((paidAmount - changeAmount).toFixed(2))),
  );
  const paymentStatus =
    grandTotal <= 0 || netPaid >= grandTotal - 0.01
      ? "paid"
      : netPaid > 0.01
        ? "partial"
        : "unpaid";

  // Save directly into unified orders table with source = "pos"
  const createdOrder = await OrderModel.create({
    data: {
      organization: orgId,
      branch: branchId,
      customer: customer ? customer.id : null,
      orderNumber: receiptNumber,
      source: "pos",
      customerName: customer ? customer.name : "Walk-in Customer",
      customerPhone: customer?.phone ?? null,
      subtotal: Number(subtotal.toFixed(2)),
      discountAmount: Number(discountAmount.toFixed(2)),
      shippingFee: 0,
      taxAmount: Number(taxAmount.toFixed(2)),
      grandTotal: Number(grandTotal.toFixed(2)),
      paidAmount: netPaid,
      dueAmount: Number(dueAmount.toFixed(2)),
      paymentStatus,
      paymentMethod,
      status: "delivered",
      stockReserved: false,
      stockDeducted: true,
      itemsCount: Math.max(1, Math.round(totalQty)),
      note: note?.trim() || "POS Counter Sale",
      createdBy: userId || null,
    },
  });

  const orderId = Number(unwrapMutationRow(createdOrder)?.id ?? 0);
  if (!orderId) {
    throw new Error("Failed to save POS order.");
  }

  const savedItems: PosSaleItemRow[] = [];

  const cartProductIds = Array.from(
    new Set(cart.map((l) => l.item.productId).filter((id) => id > 0)),
  );
  const productWarrantyMap = new Map<number, any>();
  if (cartProductIds.length > 0) {
    const wRows = (await WarrantyModel.find({
      where: {
        organization: orgId,
        entityType: "product",
        entityId: { in: cartProductIds },
      },
    }).catch(() => [])) as any[];
    for (const w of wRows ?? []) {
      productWarrantyMap.set(Number(w.entityId), w);
    }
  }
  const todayYmd = getTodayYmd();

  for (const line of cart) {
    const it = line.item;
    const itemDiscount = Math.max(0, Number(line.itemDiscount ?? 0) || 0);
    const effectiveUnitPrice = Number(
      Math.max(0, it.sellingPrice - itemDiscount).toFixed(2),
    );
    const lineTotal = Number((effectiveUnitPrice * line.quantity).toFixed(2));
    const createdItem = await OrderItemModel.create({
      data: {
        organization: orgId,
        order: orderId,
        product: it.productId,
        variant: it.variantId,
        productName: it.productName,
        variantTitle: it.hasVariants ? it.variantTitle : "Default",
        sku: it.sku,
        unitShortName: it.unitShortName,
        quantity: Number(line.quantity.toFixed(3)),
        unitPrice: effectiveUnitPrice,
        discountAmount: Number(itemDiscount.toFixed(2)),
        unitCost: Number(it.costPrice.toFixed(2)),
        taxRate: Number(it.taxRate.toFixed(2)),
        note: line.itemNote?.trim() || null,
        lineTotal,
      },
    });
    const createdItemId = Number(unwrapMutationRow(createdItem)?.id ?? 0);
    if (createdItemId > 0 && Array.isArray(line.serialNumbers)) {
      for (const sn of line.serialNumbers) {
        const cleanSn = sn.trim();
        if (!cleanSn) continue;
        await OrderItemSerialModel.create({
          data: {
            organization: orgId,
            order: orderId,
            orderItem: createdItemId,
            serialNumber: cleanSn,
          },
        }).catch(() => {});
      }
    }
    const prodW = productWarrantyMap.get(it.productId);
    if (createdItemId > 0 && prodW && Number(prodW.durationValue) > 0) {
      await WarrantyModel.create({
        data: {
          organization: orgId,
          sourceApp: "orders",
          entityType: "order_item",
          entityId: createdItemId,
          durationValue: Number(prodW.durationValue),
          durationUnit: prodW.durationUnit,
          warrantyType: prodW.warrantyType,
          startsAt: todayYmd,
          expiresAt: computeWarrantyExpiry(
            todayYmd,
            Number(prodW.durationValue),
            prodW.durationUnit,
          ),
        },
      }).catch(() => {});
    }
    savedItems.push(mapSaleItemRow(createdItem));

    // Deduct branch inventory stock & log movement
    if (it.trackInventory) {
      const existingStock = await InventoryStockModel.findOne({
        where: {
          organization: orgId,
          branch: branchId,
          variant: it.variantId,
        },
      });
      const before = existingStock ? Number(existingStock.quantity ?? 0) : 0;
      const after = Math.max(0, Number((before - line.quantity).toFixed(3)));
      const change = Number((after - before).toFixed(3));

      if (existingStock) {
        await InventoryStockModel.update({
          where: { id: Number(existingStock.id) },
          data: { quantity: after },
        });
      } else {
        await InventoryStockModel.create({
          data: {
            organization: orgId,
            branch: branchId,
            product: it.productId,
            variant: it.variantId,
            quantity: 0,
            reserved: 0,
            reorderPoint: it.reorderPoint,
            binLocation: null,
          },
        });
      }

      if (change !== 0 || !existingStock) {
        await InventoryMovementModel.create({
          data: {
            organization: orgId,
            branch: branchId,
            product: it.productId,
            variant: it.variantId,
            type: "sale",
            quantityChange: change,
            quantityBefore: before,
            quantityAfter: after,
            unitCost: it.costPrice,
            reason: `POS Sale ${receiptNumber}`,
            referenceType: "order",
            referenceId: orderId,
            createdBy: userId || null,
          },
        });
      }
    }
  }

  // Update Customer spent, orders & due ledger
  if (customer) {
    const custRaw = await CustomerModel.findById(customer.id);
    if (custRaw) {
      const prevDue = Number(custRaw.dueBalance ?? 0);
      const prevSpent = Number(custRaw.totalSpent ?? 0);
      const prevOrders = Number(custRaw.ordersCount ?? 0);
      const nextDue =
        dueAmount > 0 ? Number((prevDue + dueAmount).toFixed(2)) : prevDue;

      await CustomerModel.update({
        where: { id: customer.id },
        data: {
          dueBalance: nextDue,
          totalSpent: Number((prevSpent + grandTotal).toFixed(2)),
          ordersCount: prevOrders + 1,
          lastOrderAt: new Date(),
        },
      });

      if (dueAmount > 0) {
        await CustomerLedgerModel.create({
          data: {
            organization: orgId,
            branch: branchId,
            customer: customer.id,
            type: "sale_due",
            amount: Number(dueAmount.toFixed(2)),
            dueBefore: prevDue,
            dueAfter: nextDue,
            pointsBefore: Number(custRaw.loyaltyPoints ?? 0),
            pointsAfter: Number(custRaw.loyaltyPoints ?? 0),
            paymentMethod: "adjustment",
            referenceType: "order",
            referenceId: orderId,
            referenceCode: receiptNumber,
            note: `POS Checkout due balance`,
            createdBy: userId || null,
          },
        });
      }
    }
  }

  // Update active shift register totals
  if (netPaid > 0) {
    await Finance.syncPaid({
      orgId,
      branchId,
      sourceApp: "orders",
      sourceId: orderId,
      sourceRef: receiptNumber,
      targetAmount: netPaid,
      accountId: financeAccountId ?? null,
      paymentMethod,
      note: `POS sale (${receiptNumber})`,
      userId,
    }).catch(() => {});
  }

  if (shiftId) {
    const shiftRaw = await PosShiftModel.findById(shiftId);
    if (shiftRaw && shiftRaw.status === "open") {
      let addCash = 0;
      let addCard = 0;
      let addMobile = 0;
      for (const p of payments) {
        if (p.method === "cash") addCash += p.amount;
        else if (p.method === "card") addCard += p.amount;
        else if (p.method === "mobile_banking") addMobile += p.amount;
      }
      const netCashInDrawer = Math.max(0, Number((addCash - changeAmount).toFixed(2)));
      await PosShiftModel.update({
        where: { id: shiftId },
        data: {
          totalSales: Number(
            (Number(shiftRaw.totalSales ?? 0) + grandTotal).toFixed(2),
          ),
          cashSales: Number(
            (Number(shiftRaw.cashSales ?? 0) + netCashInDrawer).toFixed(2),
          ),
          cardSales: Number(
            (Number(shiftRaw.cardSales ?? 0) + addCard).toFixed(2),
          ),
          mobileSales: Number(
            (Number(shiftRaw.mobileSales ?? 0) + addMobile).toFixed(2),
          ),
          dueSales: Number(
            (Number(shiftRaw.dueSales ?? 0) + dueAmount).toFixed(2),
          ),
          expectedCash: Number(
            (Number(shiftRaw.expectedCash ?? 0) + netCashInDrawer).toFixed(2),
          ),
          salesCount: Number(shiftRaw.salesCount ?? 0) + 1,
        },
      });
    }
  }

  const freshOrder = await OrderModel.findById(orderId);
  const mappedSale = mapSaleRow(freshOrder ?? createdOrder);
  return {
    sale: {
      ...mappedSale,
      shiftId,
      paidAmount: Number(paidAmount.toFixed(2)),
      changeAmount: Number(changeAmount.toFixed(2)),
      payments: [...payments],
    },
    items: savedItems,
  };
}

export type PaginatedPosSalesResult = {
  sales: PosSaleRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_POS_SALES: PaginatedPosSalesResult = {
  sales: [],
  total: 0,
  page: 1,
  pages: 1,
};

export async function fetchPaginatedPosSales({
  orgId,
  branchId,
  page,
  pageSize,
  statusTab,
  methodFilter,
  searchQuery,
}: {
  orgId: number;
  branchId?: number;
  page: number;
  pageSize: number;
  statusTab: string;
  methodFilter: string;
  searchQuery: string;
}): Promise<PaginatedPosSalesResult> {
  if (!orgId) return EMPTY_PAGINATED_POS_SALES;
  const where: Record<string, any> = { organization: orgId, source: "pos" };
  if (branchId) where.branch = branchId;
  if (statusTab === "completed") {
    where.status = "delivered";
  } else if (statusTab === "refunded") {
    where.status = "returned";
  }
  if (methodFilter !== "all") {
    where.paymentMethod = methodFilter;
  }
  const needle = searchQuery.trim();
  if (needle) {
    where.OR = [
      { orderNumber: { contains: needle } },
      { customerName: { contains: needle } },
      { customerPhone: { contains: needle } },
    ];
  }

  const paged = await OrderModel.paginate({
    where,
    order: { id: "desc" },
    page,
    perpage: pageSize,
  });

  return {
    sales: paged.results.map(mapSaleRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}

export async function fetchPosSaleItems(
  orgId: number,
  saleId: number,
): Promise<PosSaleItemRow[]> {
  if (!orgId || !saleId) return [];
  const rows = await OrderItemModel.find({
    where: { organization: orgId, order: saleId },
    order: { id: "asc" },
  });
  return rows.map(mapSaleItemRow);
}

export async function refundPosSale({
  orgId,
  sale,
  userId,
}: {
  orgId: number;
  sale: PosSaleRow;
  userId: number;
}): Promise<void> {
  if (sale.status === "refunded") {
    throw new Error("This receipt is already refunded.");
  }

  const items = await fetchPosSaleItems(orgId, sale.id);
  for (const it of items) {
    if (!it.productId || !it.variantId) continue;
    const stock = await InventoryStockModel.findOne({
      where: {
        organization: orgId,
        branch: sale.branchId,
        variant: it.variantId,
      },
    });
    if (!stock) continue;
    const before = Number(stock.quantity ?? 0);
    const after = Number((before + it.quantity).toFixed(3));
    await InventoryStockModel.update({
      where: { id: Number(stock.id) },
      data: { quantity: after },
    });
    await InventoryMovementModel.create({
      data: {
        organization: orgId,
        branch: sale.branchId,
        product: it.productId,
        variant: it.variantId,
        type: "return",
        quantityChange: it.quantity,
        quantityBefore: before,
        quantityAfter: after,
        unitCost: it.unitCost,
        reason: `POS Refund ${sale.receiptNumber}`,
        referenceType: "order",
        referenceId: sale.id,
        createdBy: userId || null,
      },
    });
  }

  if (sale.customerId) {
    const cust = await CustomerModel.findById(sale.customerId);
    if (cust) {
      const prevDue = Number(cust.dueBalance ?? 0);
      const nextDue =
        sale.dueAmount > 0
          ? Number((prevDue - sale.dueAmount).toFixed(2))
          : prevDue;
      await CustomerModel.update({
        where: { id: sale.customerId },
        data: {
          dueBalance: nextDue,
          totalSpent: Math.max(
            0,
            Number((Number(cust.totalSpent ?? 0) - sale.grandTotal).toFixed(2)),
          ),
          ordersCount: Math.max(0, Number(cust.ordersCount ?? 0) - 1),
        },
      });
      if (sale.dueAmount > 0) {
        await CustomerLedgerModel.create({
          data: {
            organization: orgId,
            branch: sale.branchId,
            customer: sale.customerId,
            type: "adjustment",
            amount: sale.dueAmount,
            dueBefore: prevDue,
            dueAfter: nextDue,
            pointsBefore: Number(cust.loyaltyPoints ?? 0),
            pointsAfter: Number(cust.loyaltyPoints ?? 0),
            paymentMethod: "adjustment",
            referenceType: "order",
            referenceId: sale.id,
            referenceCode: sale.receiptNumber,
            note: `POS Refund reversal`,
            createdBy: userId || null,
          },
        });
      }
    }
  }

  await OrderModel.update({
    where: { id: sale.id },
    data: {
      status: "returned",
      paymentStatus: "refunded",
      stockDeducted: false,
    },
  });

  // Reverse any payment recorded in Finance for this POS sale
  await Finance.syncPaid({
    orgId,
    branchId: sale.branchId,
    sourceApp: "orders",
    sourceId: sale.id,
    sourceRef: sale.receiptNumber,
    targetAmount: 0,
    note: `Reversal: POS refund ${sale.receiptNumber}`,
    userId,
  }).catch(() => {});
}

export async function collectPosSaleDue({
  orgId,
  branchId,
  userId,
  sale,
  amount,
  financeAccountId,
  paymentMethod = "cash",
  note,
}: {
  orgId: number;
  branchId: number;
  userId: number;
  sale: PosSaleRow;
  amount: number;
  financeAccountId?: number | null;
  paymentMethod?: "cash" | "card" | "bank" | "mobile_banking";
  note?: string;
}): Promise<void> {
  const safeAmount = Math.max(
    0,
    Math.min(sale.dueAmount, Number(Number(amount).toFixed(2))),
  );
  if (safeAmount <= 0) {
    throw new Error("Enter a valid payment amount.");
  }

  const nextPaid = Number((sale.paidAmount + safeAmount).toFixed(2));
  const nextDue = Math.max(0, Number((sale.grandTotal - nextPaid).toFixed(2)));
  const nextPaymentStatus =
    nextDue <= 0.01 ? "paid" : nextPaid > 0.01 ? "partial" : "unpaid";

  await OrderModel.update({
    where: { id: sale.id },
    data: {
      paidAmount: nextPaid,
      dueAmount: nextDue,
      paymentStatus: nextPaymentStatus,
      ...(sale.paymentMethod === "due" ? { paymentMethod } : {}),
    },
  });

  if (sale.customerId) {
    const cust = await CustomerModel.findById(sale.customerId);
    if (cust) {
      const prevDue = Number(cust.dueBalance ?? 0);
      const nextCustDue = Math.max(
        0,
        Number((prevDue - safeAmount).toFixed(2)),
      );
      await CustomerModel.update({
        where: { id: sale.customerId },
        data: { dueBalance: nextCustDue },
      });
      await CustomerLedgerModel.create({
        data: {
          organization: orgId,
          branch: branchId,
          customer: sale.customerId,
          type: "payment_received",
          amount: safeAmount,
          dueBefore: prevDue,
          dueAfter: nextCustDue,
          pointsBefore: Number(cust.loyaltyPoints ?? 0),
          pointsAfter: Number(cust.loyaltyPoints ?? 0),
          paymentMethod,
          referenceType: "order",
          referenceId: sale.id,
          referenceCode: sale.receiptNumber,
          note: note?.trim() || `Due collected for ${sale.receiptNumber}`,
          createdBy: userId || null,
        },
      });
    }
  }

  await Finance.syncPaid({
    orgId,
    branchId,
    sourceApp: "orders",
    sourceId: sale.id,
    sourceRef: sale.receiptNumber,
    targetAmount: nextPaid,
    accountId: financeAccountId ?? null,
    paymentMethod,
    note: note?.trim() || `Due payment (${sale.receiptNumber})`,
    userId,
  });
}
