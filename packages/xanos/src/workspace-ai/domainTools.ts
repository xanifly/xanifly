import { AuditLogModel } from "xanos/db";
import type { XanosAIConfirmPreview } from "@/lib/xanos-ai";
import { getDhakaDayRange } from "./dateContext";
import { canAccessApp, collectAppAiCatalog } from "./toolRegistry";
import type { AiToolContext, AiToolDefinition } from "./types";

const DENY_PERMISSION_MSG =
  "Permission denied for your current role. Please contact a manager or organization owner.";

function checkDomainPermission(
  ctx: AiToolContext,
  appId: string,
): { ok: true } | { ok: false; message: string } {
  if (canAccessApp(appId, ctx.permissions)) return { ok: true };
  return { ok: false, message: DENY_PERMISSION_MSG };
}

function getModel(ctx: AiToolContext, name: string): any | null {
  const { models } = collectAppAiCatalog(ctx.permissions);
  return models.get(name)?.model ?? null;
}

function makeDocNumber(prefix: string): string {
  const datePart = getDhakaDayRange(0).ymd.slice(2).replace(/-/g, "");
  const randPart = String(Math.floor(1000 + Math.random() * 9000));
  return `${prefix}-${datePart}-${randPart}`;
}

function money(val: unknown, currency = "BDT"): string {
  const n = Number(val ?? 0).toFixed(2);
  const code = String(currency || "BDT").toUpperCase();
  if (code === "BDT") return `৳${n}`;
  if (code === "USD") return `$${n}`;
  if (code === "EUR") return `€${n}`;
  if (code === "GBP") return `£${n}`;
  if (code === "INR") return `₹${n}`;
  return `${code} ${n}`;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return base || `item-${Date.now().toString(36)}`;
}

function normalizePaymentMethod(
  raw: unknown,
): "cod" | "cash" | "card" | "bank" | "mobile_banking" | "due" {
  const v = String(raw ?? "cod").trim().toLowerCase();
  if (v === "cod" || v.includes("delivery")) return "cod";
  if (v === "cash") return "cash";
  if (v === "card") return "card";
  if (v === "bank") return "bank";
  if (
    v.includes("bkash") ||
    v.includes("nagad") ||
    v.includes("rocket") ||
    v.includes("mobile")
  ) {
    return "mobile_banking";
  }
  if (v === "due") return "due";
  return "cod";
}

function parseItems(
  raw: unknown,
): Array<{ product: string; qty: number; price?: number }> {
  let arr: any = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(arr)) return [];
  return arr
    .map((it) => ({
      product: String(it?.product ?? it?.name ?? it?.productName ?? "").trim(),
      qty: Number(it?.qty ?? it?.quantity ?? 0),
      price: it?.price !== undefined ? Number(it.price) : undefined,
    }))
    .filter((it) => it.product && Number.isFinite(it.qty));
}

async function writeAiAuditLog(
  ctx: AiToolContext,
  payload: {
    action: string;
    entity: string;
    entityId?: string | number | null;
    recordLabel?: string;
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
    note?: string;
  },
): Promise<void> {
  try {
    await AuditLogModel.create({
      data: {
        user: ctx.userId || null,
        organization: ctx.orgId || null,
        branch: ctx.branchId || null,
        action: `ai.${payload.action}`,
        entity: payload.entity,
        entityId:
          payload.entityId !== undefined && payload.entityId !== null
            ? String(payload.entityId)
            : null,
        metadata: {
          source: "ai_chat",
          recordLabel: payload.recordLabel ?? null,
          before: payload.before ?? null,
          after: payload.after ?? null,
          note: payload.note ?? null,
        },
      },
    });
  } catch {
    // Audit failure must never break the primary transaction response.
  }
}

async function findProductAndVariant(
  ctx: AiToolContext,
  query: string,
): Promise<{
  error?: string;
  product?: any;
  variant?: any;
  stockRow?: any;
}> {
  const ProductModel = getModel(ctx, "products");
  const VariantModel = getModel(ctx, "product_variants");
  const StockModel = getModel(ctx, "inventory_stocks");
  if (!ProductModel) return { error: "Products module is unavailable." };

  const q = String(query ?? "").trim();
  if (!q) return { error: "Product name is required." };

  const rows = await ProductModel.find({
    where: {
      organization: ctx.orgId,
      name: { contains: q, mode: "insensitive" },
    },
    limit: { take: 5, skip: 0 },
  });
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) {
    return { error: `No product found matching "${q}".` };
  }
  const exact = list.find(
    (p: any) => String(p.name).toLowerCase() === q.toLowerCase(),
  );
  const product = exact ?? list[0];
  if (!exact && list.length > 1) {
    return {
      error: `Multiple products matched "${q}": ${list.map((p: any) => p.name).join(", ")}. Ask the user to specify.`,
    };
  }

  let variant: any = null;
  if (VariantModel) {
    const vRows = await VariantModel.find({
      where: { organization: ctx.orgId, product: product.id },
      order: { isDefault: "desc", id: "asc" },
      limit: { take: 1, skip: 0 },
    });
    variant = Array.isArray(vRows) ? (vRows[0] ?? null) : null;
  }

  let stockRow: any = null;
  if (StockModel && variant?.id) {
    const stockWhere: Record<string, any> = {
      organization: ctx.orgId,
      variant: variant.id,
    };
    if (ctx.branchId) stockWhere.branch = ctx.branchId;
    stockRow = await StockModel.findOne({ where: stockWhere }).catch(() => null);
  }

  return { product, variant, stockRow };
}

async function resolveOrder(
  ctx: AiToolContext,
  ref: string,
): Promise<{ error?: string; order?: any }> {
  const OrderModel = getModel(ctx, "orders");
  if (!OrderModel) return { error: "Orders module is unavailable." };

  const q = String(ref ?? "").trim();
  if (!q) return { error: "Order number or customer name is required." };

  const byNum = await OrderModel.findOne({
    where: { organization: ctx.orgId, orderNumber: q },
  }).catch(() => null);
  if (byNum) return { order: byNum };

  const rows = await OrderModel.find({
    where: {
      organization: ctx.orgId,
      OR: [
        { orderNumber: { contains: q, mode: "insensitive" } },
        { customerName: { contains: q, mode: "insensitive" } },
      ],
    },
    order: { id: "desc" },
    limit: { take: 5, skip: 0 },
  }).catch(() => []);
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) {
    return { error: `No order found matching "${q}".` };
  }
  if (list.length > 1) {
    const choices = list
      .map(
        (o: any) =>
          `${o.orderNumber} (${o.customerName}, ${money(o.grandTotal, ctx.currency)})`,
      )
      .join(", ");
    return {
      error: `Multiple orders matched "${q}": ${choices}. Ask the user which order number they mean.`,
    };
  }
  return { order: list[0] };
}

async function resolveShipment(
  ctx: AiToolContext,
  ref: string,
): Promise<{ error?: string; shipment?: any }> {
  const ShipmentModel = getModel(ctx, "shipments");
  if (!ShipmentModel) return { error: "Shipments module is unavailable." };

  const q = String(ref ?? "").trim();
  if (!q) return { error: "Shipment number or order number is required." };

  const byNum = await ShipmentModel.findOne({
    where: { organization: ctx.orgId, shipmentNumber: q },
  }).catch(() => null);
  if (byNum) return { shipment: byNum };

  const rows = await ShipmentModel.find({
    where: {
      organization: ctx.orgId,
      OR: [
        { shipmentNumber: { contains: q, mode: "insensitive" } },
        { orderNumber: { contains: q, mode: "insensitive" } },
        { recipientName: { contains: q, mode: "insensitive" } },
      ],
    },
    order: { id: "desc" },
    limit: { take: 5, skip: 0 },
  }).catch(() => []);
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) {
    return { error: `No shipment found matching "${q}".` };
  }
  if (list.length > 1) {
    const choices = list
      .map((s: any) => `${s.shipmentNumber} (${s.recipientName})`)
      .join(", ");
    return {
      error: `Multiple shipments matched "${q}": ${choices}. Ask the user which shipment number they mean.`,
    };
  }
  return { shipment: list[0] };
}

export const domainAiTools: AiToolDefinition[] = [
  {
    name: "create_order",
    description:
      "Create a new order with validated line items, server-computed totals, org-date order number, and exact payment method (COD stays 'cod', never 'cash'/'pos'). ALWAYS use this tool instead of generic CRUD to create orders.",
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Create Order",
    parameters: {
      type: "object",
      properties: {
        customer: {
          type: "string",
          description: "Customer name (or existing customer name).",
        },
        phone: {
          type: "string",
          description: "Optional customer phone number.",
        },
        address: {
          type: "string",
          description: "Optional delivery address.",
        },
        items: {
          type: "string",
          description:
            'JSON array of items: [{"product":"Product Name","qty":1}]. Quantity must be > 0.',
        },
        paymentMethod: {
          type: "string",
          description:
            'Payment method: "cod", "cash", "card", "bank", "mobile_banking", or "due".',
        },
        shippingFee: {
          type: "number",
          description: "Optional shipping/delivery charge (default 0).",
        },
        note: {
          type: "string",
          description: "Optional order note (never put street address here).",
        },
      },
      required: ["customer", "items"],
    },
    async buildConfirmationPreview(args, ctx): Promise<XanosAIConfirmPreview> {
      const perm = checkDomainPermission(ctx, "orders");
      if (!perm.ok) return { title: "Permission Denied", error: perm.message };

      const customerName = String(args.customer ?? "").trim();
      const parsedItems = parseItems(args.items);
      if (!customerName) {
        return { title: "Create Order", error: "Customer name is required." };
      }
      if (parsedItems.length === 0) {
        return {
          title: "Create Order",
          error: "At least one valid item with quantity is required.",
        };
      }

      const resolvedItems: Array<{
        name: string;
        qty: number;
        price: number;
        total: number;
      }> = [];
      let subtotal = 0;
      for (const it of parsedItems) {
        if (it.qty <= 0) {
          return {
            title: "Create Order",
            error: `Quantity for "${it.product}" must be greater than 0.`,
          };
        }
        const hit = await findProductAndVariant(ctx, it.product);
        if (hit.error) return { title: "Create Order", error: hit.error };
        const price =
          it.price !== undefined && Number.isFinite(it.price) && it.price >= 0
            ? it.price
            : Number(hit.variant?.sellingPrice ?? 0);
        const total = Number((price * it.qty).toFixed(2));
        subtotal += total;
        resolvedItems.push({ name: hit.product.name, qty: it.qty, price, total });
      }

      const shipping = Math.max(0, Number(args.shippingFee ?? 0) || 0);
      const grandTotal = Number((subtotal + shipping).toFixed(2));
      const paymentMethod = normalizePaymentMethod(args.paymentMethod);

      const fields: XanosAIConfirmPreview["fields"] = [
        { label: "Customer", after: customerName },
      ];
      if (args.phone) fields.push({ label: "Phone", after: String(args.phone) });
      if (args.address) {
        fields.push({ label: "Address", after: String(args.address) });
      }
      fields.push({
        label: "Payment",
        after: paymentMethod.toUpperCase(),
      });
      if (shipping > 0) {
        fields.push({
          label: "Shipping",
          after: money(shipping, ctx.currency),
        });
      }

      return {
        title: "Create Order",
        recordLabel: customerName,
        fields,
        items: resolvedItems,
        amountImpact: `${money(grandTotal, ctx.currency)} (${paymentMethod.toUpperCase()})`,
        confirmLabel: "Confirm Order",
      };
    },
    async execute(args, ctx) {
      const perm = checkDomainPermission(ctx, "orders");
      if (!perm.ok) return { ok: false, message: perm.message };

      const OrderModel = getModel(ctx, "orders");
      const OrderItemModel = getModel(ctx, "order_items");
      const CustomerModel = getModel(ctx, "customers");
      if (!OrderModel || !OrderItemModel) {
        return { ok: false, message: "Orders module is unavailable." };
      }

      const customerName = String(args.customer ?? "").trim();
      const parsedItems = parseItems(args.items);
      if (!customerName || parsedItems.length === 0) {
        return {
          ok: false,
          message: "Customer name and at least one item are required.",
        };
      }

      let customerRow: any = null;
      if (CustomerModel) {
        customerRow = await CustomerModel.findOne({
          where: {
            organization: ctx.orgId,
            name: { contains: customerName, mode: "insensitive" },
          },
        }).catch(() => null);
      }

      const linePayloads: Array<Record<string, any>> = [];
      let subtotal = 0;
      for (const it of parsedItems) {
        if (it.qty <= 0) {
          return {
            ok: false,
            message: `Quantity for "${it.product}" must be greater than 0.`,
          };
        }
        const hit = await findProductAndVariant(ctx, it.product);
        if (hit.error) return { ok: false, message: hit.error };
        const unitPrice =
          it.price !== undefined && Number.isFinite(it.price) && it.price >= 0
            ? it.price
            : Number(hit.variant?.sellingPrice ?? 0);
        const lineTotal = Number((unitPrice * it.qty).toFixed(2));
        subtotal += lineTotal;
        linePayloads.push({
          organization: ctx.orgId,
          product: hit.product.id,
          variant: hit.variant?.id ?? null,
          productName: hit.product.name,
          variantTitle: hit.variant?.title ?? "Default",
          sku: hit.variant?.sku ?? null,
          quantity: it.qty,
          unitPrice,
          unitCost: Number(hit.variant?.costPrice ?? 0),
          lineTotal,
        });
      }

      const shippingFee = Math.max(0, Number(args.shippingFee ?? 0) || 0);
      const grandTotal = Number((subtotal + shippingFee).toFixed(2));
      const paymentMethod = normalizePaymentMethod(args.paymentMethod);
      const orderNumber = makeDocNumber("ORD");

      const cleanAddress = String(args.address ?? "").trim();
      if (cleanAddress && customerRow?.id && !customerRow.address) {
        await CustomerModel.update({
          where: { id: customerRow.id },
          data: { address: cleanAddress },
        }).catch(() => {});
      }

      try {
        const created = await OrderModel.create({
          data: {
            organization: ctx.orgId,
            branch: ctx.branchId,
            customer: customerRow?.id ?? null,
            orderNumber,
            source: "manual",
            customerName: customerRow?.name ?? customerName,
            customerPhone:
              String(args.phone ?? customerRow?.phone ?? "").trim() || null,
            subtotal,
            shippingFee,
            grandTotal,
            paidAmount: 0,
            dueAmount: grandTotal,
            paymentStatus: "unpaid",
            paymentMethod,
            status: "pending",
            itemsCount: linePayloads.length,
            note: String(args.note ?? "").trim() || null,
            createdBy: ctx.userId ?? null,
          },
        });
        const orderRow = Array.isArray(created) ? created[0] : created;
        for (const line of linePayloads) {
          await OrderItemModel.create({
            data: { ...line, order: orderRow.id },
          });
        }

        await writeAiAuditLog(ctx, {
          action: "order.create",
          entity: "orders",
          entityId: orderRow.id,
          recordLabel: orderNumber,
          after: {
            orderNumber,
            customerName: customerRow?.name ?? customerName,
            grandTotal,
            paymentMethod,
            itemsCount: linePayloads.length,
          },
        });

        return {
          ok: true,
          message: `Order ${orderNumber} created (${linePayloads.length} item(s), total ${money(grandTotal, ctx.currency)}, ${paymentMethod.toUpperCase()}).`,
          data: {
            orderNumber,
            customerName: customerRow?.name ?? customerName,
            grandTotal,
            paymentMethod,
            itemsCount: linePayloads.length,
          },
        };
      } catch {
        return { ok: false, message: "Failed to create order." };
      }
    },
  },

  {
    name: "create_product",
    description:
      "Create a new product WITH its default variant (sellingPrice) AND initial inventory stock atomically in one step so stock is NEVER dropped to 0.",
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Create Product",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Product name." },
        price: { type: "number", description: "Selling price (>= 0)." },
        stock: {
          type: "number",
          description: "Initial stock quantity (>= 0, default 0).",
        },
        costPrice: {
          type: "number",
          description: "Optional purchase/cost price (>= 0).",
        },
        sku: { type: "string", description: "Optional SKU code." },
        description: {
          type: "string",
          description: "Optional short description.",
        },
      },
      required: ["name", "price"],
    },
    async buildConfirmationPreview(args, ctx): Promise<XanosAIConfirmPreview> {
      const perm = checkDomainPermission(ctx, "products");
      if (!perm.ok) return { title: "Permission Denied", error: perm.message };

      const name = String(args.name ?? "").trim();
      const price = Number(args.price ?? 0);
      const stock = Math.max(0, Number(args.stock ?? 0) || 0);
      if (!name) {
        return { title: "Create Product", error: "Product name is required." };
      }
      if (!Number.isFinite(price) || price < 0) {
        return {
          title: "Create Product",
          error: "A valid selling price is required.",
        };
      }

      const fields: XanosAIConfirmPreview["fields"] = [
        { label: "Name", after: name },
        { label: "Selling Price", after: money(price, ctx.currency) },
        { label: "Initial Stock", after: `${stock} pcs` },
      ];
      if (args.costPrice !== undefined) {
        fields.push({
          label: "Cost Price",
          after: money(args.costPrice, ctx.currency),
        });
      }
      if (args.sku) fields.push({ label: "SKU", after: String(args.sku) });

      return {
        title: "Create Product",
        recordLabel: name,
        fields,
        amountImpact: `${money(price, ctx.currency)} | Stock: ${stock} pcs`,
        confirmLabel: "Create Product",
      };
    },
    async execute(args, ctx) {
      const perm = checkDomainPermission(ctx, "products");
      if (!perm.ok) return { ok: false, message: perm.message };

      const ProductModel = getModel(ctx, "products");
      const VariantModel = getModel(ctx, "product_variants");
      const StockModel = getModel(ctx, "inventory_stocks");
      if (!ProductModel || !VariantModel) {
        return { ok: false, message: "Products module is unavailable." };
      }

      const name = String(args.name ?? "").trim();
      const price = Math.max(0, Number(args.price ?? 0) || 0);
      const stock = Math.max(0, Number(args.stock ?? 0) || 0);
      const costPrice = Math.max(0, Number(args.costPrice ?? 0) || 0);
      if (!name) return { ok: false, message: "Product name is required." };

      try {
        const created = await ProductModel.create({
          data: {
            organization: ctx.orgId,
            name,
            slug: slugify(name),
            shortDescription: String(args.description ?? "").trim() || null,
            productType: "physical",
            hasVariants: false,
            trackInventory: true,
            status: "active",
            createdBy: ctx.userId ?? null,
          },
        });
        const productRow = Array.isArray(created) ? created[0] : created;

        const createdVar = await VariantModel.create({
          data: {
            organization: ctx.orgId,
            product: productRow.id,
            title: "Default",
            sku: String(args.sku ?? "").trim() || null,
            costPrice,
            sellingPrice: price,
            isDefault: true,
            status: "active",
          },
        });
        const variantRow = Array.isArray(createdVar)
          ? createdVar[0]
          : createdVar;

        if (StockModel && ctx.branchId) {
          await StockModel.create({
            data: {
              organization: ctx.orgId,
              branch: ctx.branchId,
              product: productRow.id,
              variant: variantRow.id,
              quantity: stock,
              reserved: 0,
            },
          });
        }

        await writeAiAuditLog(ctx, {
          action: "product.create",
          entity: "products",
          entityId: productRow.id,
          recordLabel: name,
          after: { name, sellingPrice: price, costPrice, stock },
        });

        return {
          ok: true,
          message: `Product "${name}" created (price ${money(price, ctx.currency)}, stock ${stock} pcs).`,
          data: { name, price, stock },
        };
      } catch {
        return { ok: false, message: "Failed to create product." };
      }
    },
  },

  {
    name: "set_stock",
    description:
      "Set a product's inventory stock to an EXACT absolute quantity (upsert — never adds/duplicates).",
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Update Stock",
    parameters: {
      type: "object",
      properties: {
        product: { type: "string", description: "Product name." },
        quantity: {
          type: "number",
          description: "Exact target stock quantity (>= 0).",
        },
      },
      required: ["product", "quantity"],
    },
    async buildConfirmationPreview(args, ctx): Promise<XanosAIConfirmPreview> {
      const perm = checkDomainPermission(ctx, "inventory");
      if (!perm.ok) return { title: "Permission Denied", error: perm.message };

      const qty = Number(args.quantity);
      if (!Number.isFinite(qty) || qty < 0) {
        return {
          title: "Update Stock",
          error: "Stock quantity must be 0 or greater.",
        };
      }
      const hit = await findProductAndVariant(ctx, String(args.product ?? ""));
      if (hit.error) return { title: "Update Stock", error: hit.error };

      const beforeQty = Number(hit.stockRow?.quantity ?? 0);
      const isZero = qty === 0;
      return {
        title: "Update Stock",
        recordLabel: hit.product.name,
        destructive: isZero,
        warnings: isZero
          ? ["This product will be marked out of stock."]
          : undefined,
        fields: [
          { label: "Product", after: hit.product.name },
          { label: "Stock", before: `${beforeQty} pcs`, after: `${qty} pcs` },
        ],
        confirmLabel: isZero ? "Set to 0" : "Update Stock",
      };
    },
    async execute(args, ctx) {
      const perm = checkDomainPermission(ctx, "inventory");
      if (!perm.ok) return { ok: false, message: perm.message };

      const StockModel = getModel(ctx, "inventory_stocks");
      if (!StockModel) {
        return { ok: false, message: "Inventory module is unavailable." };
      }

      const qty = Number(args.quantity);
      if (!Number.isFinite(qty) || qty < 0) {
        return { ok: false, message: "Stock quantity must be 0 or greater." };
      }

      const hit = await findProductAndVariant(ctx, String(args.product ?? ""));
      if (hit.error) return { ok: false, message: hit.error };
      if (!hit.variant?.id) {
        return { ok: false, message: "Product variant not found." };
      }

      const beforeQty = Number(hit.stockRow?.quantity ?? 0);
      try {
        if (hit.stockRow?.id) {
          await StockModel.update({
            where: { id: hit.stockRow.id },
            data: { quantity: qty },
          });
        } else {
          await StockModel.create({
            data: {
              organization: ctx.orgId,
              branch: ctx.branchId,
              product: hit.product.id,
              variant: hit.variant.id,
              quantity: qty,
              reserved: 0,
            },
          });
        }

        await writeAiAuditLog(ctx, {
          action: "inventory.set_stock",
          entity: "inventory_stocks",
          entityId: hit.product.id,
          recordLabel: hit.product.name,
          before: { quantity: beforeQty },
          after: { quantity: qty },
        });

        return {
          ok: true,
          message: `Stock for "${hit.product.name}" updated from ${beforeQty} to ${qty} pcs.`,
          data: { product: hit.product.name, before: beforeQty, after: qty },
        };
      } catch {
        return { ok: false, message: "Failed to update stock." };
      }
    },
  },

  {
    name: "update_product_status",
    description:
      'Change a product status ("active", "draft", or "archived"). Note: "archived" represents inactive/disabled in the database — when replying to the user, use their wording (e.g. "inactive"). Set zeroStock=true for compound commands like setting a product inactive and stock to 0 in one step.',
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Update Product Status",
    parameters: {
      type: "object",
      properties: {
        product: { type: "string", description: "Product name." },
        status: {
          type: "string",
          enum: ["active", "draft", "archived"],
          description: 'Target status. Use "archived" for inactive/off.',
        },
        zeroStock: {
          type: "boolean",
          description: "If true, also set stock quantity to 0 atomically.",
        },
      },
      required: ["product", "status"],
    },
    async buildConfirmationPreview(args, ctx): Promise<XanosAIConfirmPreview> {
      const perm = checkDomainPermission(ctx, "products");
      if (!perm.ok) return { title: "Permission Denied", error: perm.message };
      if (args.zeroStock) {
        const invPerm = checkDomainPermission(ctx, "inventory");
        if (!invPerm.ok) {
          return { title: "Permission Denied", error: invPerm.message };
        }
      }

      const hit = await findProductAndVariant(ctx, String(args.product ?? ""));
      if (hit.error) return { title: "Update Product", error: hit.error };

      const targetStatus = String(args.status ?? "archived").toLowerCase();
      const beforeQty = Number(hit.stockRow?.quantity ?? 0);
      const destructive =
        targetStatus === "archived" || Boolean(args.zeroStock);
      const fields: XanosAIConfirmPreview["fields"] = [
        { label: "Product", after: hit.product.name },
        {
          label: "Status",
          before: String(hit.product.status ?? "active"),
          after: targetStatus,
        },
      ];
      if (args.zeroStock) {
        fields.push({
          label: "Stock",
          before: `${beforeQty} pcs`,
          after: "0 pcs",
        });
      }

      const warnings: string[] = [];
      if (targetStatus === "archived") {
        warnings.push("Archived products cannot be selected for new orders.");
      }
      if (args.zeroStock) {
        warnings.push("Stock will be set to 0.");
      }

      return {
        title: args.zeroStock
          ? "Deactivate Product & Zero Stock"
          : "Update Product Status",
        recordLabel: hit.product.name,
        destructive,
        warnings: warnings.length > 0 ? warnings : undefined,
        fields,
        confirmLabel: "Confirm",
      };
    },
    async execute(args, ctx) {
      const perm = checkDomainPermission(ctx, "products");
      if (!perm.ok) return { ok: false, message: perm.message };
      if (args.zeroStock) {
        const invPerm = checkDomainPermission(ctx, "inventory");
        if (!invPerm.ok) return { ok: false, message: invPerm.message };
      }

      const ProductModel = getModel(ctx, "products");
      const StockModel = getModel(ctx, "inventory_stocks");
      if (!ProductModel) {
        return { ok: false, message: "Products module is unavailable." };
      }

      const hit = await findProductAndVariant(ctx, String(args.product ?? ""));
      if (hit.error) return { ok: false, message: hit.error };

      const targetStatus = String(args.status ?? "archived").toLowerCase();
      const beforeStatus = String(hit.product.status ?? "active");
      const beforeQty = Number(hit.stockRow?.quantity ?? 0);

      try {
        await ProductModel.update({
          where: { id: hit.product.id },
          data: { status: targetStatus },
        });
        if (args.zeroStock && StockModel && hit.variant?.id) {
          if (hit.stockRow?.id) {
            await StockModel.update({
              where: { id: hit.stockRow.id },
              data: { quantity: 0 },
            });
          } else if (ctx.branchId) {
            await StockModel.create({
              data: {
                organization: ctx.orgId,
                branch: ctx.branchId,
                product: hit.product.id,
                variant: hit.variant.id,
                quantity: 0,
                reserved: 0,
              },
            });
          }
        }

        await writeAiAuditLog(ctx, {
          action: args.zeroStock
            ? "product.deactivate_and_zero_stock"
            : "product.status_update",
          entity: "products",
          entityId: hit.product.id,
          recordLabel: hit.product.name,
          before: args.zeroStock
            ? { status: beforeStatus, quantity: beforeQty }
            : { status: beforeStatus },
          after: args.zeroStock
            ? { status: targetStatus, quantity: 0 }
            : { status: targetStatus },
        });

        return {
          ok: true,
          message: args.zeroStock
            ? `Product "${hit.product.name}" set to ${targetStatus} and stock set to 0 pcs.`
            : `Product "${hit.product.name}" status updated to ${targetStatus}.`,
          data: {
            product: hit.product.name,
            status: targetStatus,
            zeroStock: Boolean(args.zeroStock),
          },
        };
      } catch {
        return { ok: false, message: "Failed to update product." };
      }
    },
  },

  {
    name: "confirm_order",
    description: "Confirm a pending order by orderNumber or customer name.",
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Confirm Order",
    parameters: {
      type: "object",
      properties: {
        order: {
          type: "string",
          description: "Order number (e.g. ORD-...) or customer name.",
        },
      },
      required: ["order"],
    },
    async buildConfirmationPreview(args, ctx): Promise<XanosAIConfirmPreview> {
      const perm = checkDomainPermission(ctx, "orders");
      if (!perm.ok) return { title: "Permission Denied", error: perm.message };

      const hit = await resolveOrder(ctx, String(args.order ?? ""));
      if (hit.error) return { title: "Confirm Order", error: hit.error };
      const o = hit.order;
      return {
        title: "Confirm Order",
        recordLabel: o.orderNumber,
        fields: [
          { label: "Order", after: o.orderNumber },
          { label: "Customer", after: o.customerName },
          { label: "Total", after: money(o.grandTotal, ctx.currency) },
          { label: "Status", before: String(o.status), after: "confirmed" },
        ],
        confirmLabel: "Confirm Order",
      };
    },
    async execute(args, ctx) {
      const perm = checkDomainPermission(ctx, "orders");
      if (!perm.ok) return { ok: false, message: perm.message };

      const OrderModel = getModel(ctx, "orders");
      const hit = await resolveOrder(ctx, String(args.order ?? ""));
      if (hit.error) return { ok: false, message: hit.error };
      const o = hit.order;

      await OrderModel.update({
        where: { id: o.id },
        data: { status: "confirmed" },
      });
      await writeAiAuditLog(ctx, {
        action: "order.confirm",
        entity: "orders",
        entityId: o.id,
        recordLabel: o.orderNumber,
        before: { status: o.status },
        after: { status: "confirmed" },
      });
      return {
        ok: true,
        message: `Order ${o.orderNumber} confirmed.`,
        data: { orderNumber: o.orderNumber, status: "confirmed" },
      };
    },
  },

  {
    name: "cancel_order",
    description:
      "Cancel an order (NEVER targets shipments). Checks for active shipments and warns clearly; sets dueAmount to 0.",
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Cancel Order",
    parameters: {
      type: "object",
      properties: {
        order: {
          type: "string",
          description: "Order number (e.g. ORD-...) or customer name.",
        },
        reason: {
          type: "string",
          description: "Optional cancellation reason.",
        },
      },
      required: ["order"],
    },
    async buildConfirmationPreview(args, ctx): Promise<XanosAIConfirmPreview> {
      const perm = checkDomainPermission(ctx, "orders");
      if (!perm.ok) return { title: "Permission Denied", error: perm.message };

      const hit = await resolveOrder(ctx, String(args.order ?? ""));
      if (hit.error) return { title: "Cancel Order", error: hit.error };
      const o = hit.order;
      if (String(o.status) === "cancelled") {
        return {
          title: "Cancel Order",
          error: `Order ${o.orderNumber} is already cancelled.`,
        };
      }

      const ShipmentModel = getModel(ctx, "shipments");
      const warnings: string[] = [];
      if (ShipmentModel) {
        const activeShipments = await ShipmentModel.find({
          where: {
            organization: ctx.orgId,
            OR: [
              { order: o.id },
              ...(o.orderNumber ? [{ orderNumber: o.orderNumber }] : []),
            ],
          },
          limit: { take: 5, skip: 0 },
        }).catch(() => []);
        const openOnes = (
          Array.isArray(activeShipments) ? activeShipments : []
        ).filter((s: any) => s.status !== "cancelled" && s.status !== "returned");
        if (openOnes.length > 0) {
          warnings.push(
            `Active shipment(s) exist for this order: ${openOnes.map((s: any) => s.shipmentNumber).join(", ")}. Cancel them separately if needed.`,
          );
        }
      }

      return {
        title: "Cancel Order",
        recordLabel: o.orderNumber,
        destructive: true,
        warnings: warnings.length > 0 ? warnings : undefined,
        fields: [
          { label: "Order", after: o.orderNumber },
          { label: "Customer", after: o.customerName },
          { label: "Status", before: String(o.status), after: "cancelled" },
          {
            label: "Due Amount",
            before: money(o.dueAmount, ctx.currency),
            after: money(0, ctx.currency),
          },
        ],
        amountImpact: money(o.grandTotal, ctx.currency),
        confirmLabel: "Cancel Order",
      };
    },
    async execute(args, ctx) {
      const perm = checkDomainPermission(ctx, "orders");
      if (!perm.ok) return { ok: false, message: perm.message };

      const OrderModel = getModel(ctx, "orders");
      const hit = await resolveOrder(ctx, String(args.order ?? ""));
      if (hit.error) return { ok: false, message: hit.error };
      const o = hit.order;

      await OrderModel.update({
        where: { id: o.id },
        data: { status: "cancelled", dueAmount: 0 },
      });
      await writeAiAuditLog(ctx, {
        action: "order.cancel",
        entity: "orders",
        entityId: o.id,
        recordLabel: o.orderNumber,
        before: { status: o.status, dueAmount: Number(o.dueAmount ?? 0) },
        after: { status: "cancelled", dueAmount: 0 },
        note: String(args.reason ?? "").trim() || undefined,
      });

      return {
        ok: true,
        message: `Order ${o.orderNumber} cancelled (due set to ${money(0, ctx.currency)}).`,
        data: { orderNumber: o.orderNumber, status: "cancelled", dueAmount: 0 },
      };
    },
  },

  {
    name: "cancel_shipment",
    description:
      "Cancel a shipment record by shipmentNumber or linked orderNumber. ONLY call this when the user explicitly asks to cancel a SHIPMENT or COURIER (e.g. 'cancel shipment', 'shipment cancel koro', 'courier cancel koro'). NEVER call this when the user says 'order' or 'oi order ta cancel koro' — ALWAYS call cancel_order for orders, even if a shipment was just created or mentioned.",
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Cancel Shipment",
    parameters: {
      type: "object",
      properties: {
        shipment: {
          type: "string",
          description: "Shipment number (e.g. SHP-...) or order number.",
        },
      },
      required: ["shipment"],
    },
    async buildConfirmationPreview(args, ctx): Promise<XanosAIConfirmPreview> {
      const perm = checkDomainPermission(ctx, "shipments");
      if (!perm.ok) return { title: "Permission Denied", error: perm.message };

      const hit = await resolveShipment(ctx, String(args.shipment ?? ""));
      if (hit.error) return { title: "Cancel Shipment", error: hit.error };
      const s = hit.shipment;
      if (String(s.status) === "cancelled") {
        return {
          title: "Cancel Shipment",
          error: `Shipment ${s.shipmentNumber} is already cancelled.`,
        };
      }
      return {
        title: "Cancel Shipment",
        recordLabel: s.shipmentNumber,
        destructive: true,
        fields: [
          { label: "Shipment", after: s.shipmentNumber },
          { label: "Recipient", after: s.recipientName },
          { label: "Order", after: s.orderNumber || "—" },
          { label: "Status", before: String(s.status), after: "cancelled" },
        ],
        confirmLabel: "Cancel Shipment",
      };
    },
    async execute(args, ctx) {
      const perm = checkDomainPermission(ctx, "shipments");
      if (!perm.ok) return { ok: false, message: perm.message };

      const ShipmentModel = getModel(ctx, "shipments");
      const hit = await resolveShipment(ctx, String(args.shipment ?? ""));
      if (hit.error) return { ok: false, message: hit.error };
      const s = hit.shipment;

      await ShipmentModel.update({
        where: { id: s.id },
        data: { status: "cancelled" },
      });
      await writeAiAuditLog(ctx, {
        action: "shipment.cancel",
        entity: "shipments",
        entityId: s.id,
        recordLabel: s.shipmentNumber,
        before: { status: s.status },
        after: { status: "cancelled" },
      });

      return {
        ok: true,
        message: `Shipment ${s.shipmentNumber} cancelled.`,
        data: { shipmentNumber: s.shipmentNumber, status: "cancelled" },
      };
    },
  },

  {
    name: "create_shipment",
    description:
      "Create an internal shipment record linked to an order (auto-fills recipientName, phone, address, and COD amount from the order). ALWAYS use this confirmed tool instead of opening the shipments:create drawer.",
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Create Shipment",
    parameters: {
      type: "object",
      properties: {
        order: {
          type: "string",
          description: "Order number (e.g. ORD-...) or customer name.",
        },
        recipientName: {
          type: "string",
          description: "Optional recipient name override (defaults to order customerName).",
        },
        recipientPhone: {
          type: "string",
          description: "Optional recipient phone override.",
        },
        address: {
          type: "string",
          description: "Optional delivery address.",
        },
        courierName: {
          type: "string",
          description: "Optional courier name (e.g. Steadfast, Pathao, RedX).",
        },
        shippingFee: {
          type: "number",
          description: "Optional shipping fee.",
        },
      },
      required: ["order"],
    },
    async buildConfirmationPreview(args, ctx): Promise<XanosAIConfirmPreview> {
      const perm = checkDomainPermission(ctx, "shipments");
      if (!perm.ok) return { title: "Permission Denied", error: perm.message };

      const hit = await resolveOrder(ctx, String(args.order ?? ""));
      if (hit.error) return { title: "Create Shipment", error: hit.error };
      const o = hit.order;
      const recipientName = String(args.recipientName ?? o.customerName ?? "").trim();
      if (!recipientName) {
        return { title: "Create Shipment", error: "Recipient name is required." };
      }
      const codAmount =
        o.paymentMethod === "cod" ? Number(o.dueAmount ?? o.grandTotal ?? 0) : 0;
      const fields: XanosAIConfirmPreview["fields"] = [
        { label: "Order", after: o.orderNumber },
        { label: "Recipient", after: recipientName },
      ];
      if (args.recipientPhone || o.customerPhone) {
        fields.push({
          label: "Phone",
          after: String(args.recipientPhone ?? o.customerPhone),
        });
      }
      if (args.address) {
        fields.push({ label: "Address", after: String(args.address) });
      }
      if (args.courierName) {
        fields.push({ label: "Courier", after: String(args.courierName) });
      }
      if (codAmount > 0) {
        fields.push({ label: "COD Amount", after: money(codAmount, ctx.currency) });
      }
      return {
        title: "Create Shipment",
        recordLabel: o.orderNumber,
        fields,
        amountImpact: codAmount > 0 ? `COD: ${money(codAmount, ctx.currency)}` : undefined,
        confirmLabel: "Create Shipment",
      };
    },
    async execute(args, ctx) {
      const perm = checkDomainPermission(ctx, "shipments");
      if (!perm.ok) return { ok: false, message: perm.message };

      const ShipmentModel = getModel(ctx, "shipments");
      if (!ShipmentModel) {
        return { ok: false, message: "Shipments module is unavailable." };
      }
      const hit = await resolveOrder(ctx, String(args.order ?? ""));
      if (hit.error) return { ok: false, message: hit.error };
      const o = hit.order;

      const shipmentNumber = makeDocNumber("SHP");
      const recipientName =
        String(args.recipientName ?? o.customerName ?? "").trim() || "Customer";
      const codAmount =
        o.paymentMethod === "cod" ? Number(o.dueAmount ?? o.grandTotal ?? 0) : 0;

      try {
        const created = await ShipmentModel.create({
          data: {
            organization: ctx.orgId,
            branch: ctx.branchId,
            order: o.id,
            shipmentNumber,
            orderNumber: o.orderNumber,
            recipientName,
            recipientPhone:
              String(args.recipientPhone ?? o.customerPhone ?? "").trim() || null,
            address: String(args.address ?? "").trim() || null,
            courierName: String(args.courierName ?? "").trim() || null,
            shippingFee: Math.max(0, Number(args.shippingFee ?? o.shippingFee ?? 0) || 0),
            codAmount,
            status: "pending",
            createdBy: ctx.userId ?? null,
          },
        });
        const row = Array.isArray(created) ? created[0] : created;
        await writeAiAuditLog(ctx, {
          action: "shipment.create",
          entity: "shipments",
          entityId: row.id,
          recordLabel: shipmentNumber,
          after: { shipmentNumber, orderNumber: o.orderNumber, recipientName, codAmount },
        });
        return {
          ok: true,
          message: `Shipment ${shipmentNumber} created for order ${o.orderNumber}.`,
          data: { shipmentNumber, orderNumber: o.orderNumber, recipientName, codAmount },
        };
      } catch {
        return { ok: false, message: "Failed to create shipment." };
      }
    },
  },

  {
    name: "get_product_stock",
    description:
      "Look up exact current branch stock quantity and selling price for a product by name (case-insensitive partial match). ALWAYS use this when asked about a specific product's stock.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        product: { type: "string", description: "Product name." },
      },
      required: ["product"],
    },
    async execute(args, ctx) {
      const hit = await findProductAndVariant(ctx, String(args.product ?? ""));
      if (hit.error) return { ok: false, message: hit.error };
      const qty = Number(hit.stockRow?.quantity ?? 0);
      const reserved = Number(hit.stockRow?.reserved ?? 0);
      const available = Math.max(0, qty - reserved);
      const price = Number(hit.variant?.sellingPrice ?? 0);
      return {
        ok: true,
        message: `${hit.product.name}: stock ${qty} pcs (available ${available} pcs), price ${money(price, ctx.currency)}.`,
        data: {
          product: hit.product.name,
          status: hit.product.status,
          stock: qty,
          reserved,
          available,
          sellingPrice: price,
        },
      };
    },
  },
];
