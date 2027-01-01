import { extractRelationId } from "xanos";
import { CustomerModel } from "@xanos/customers/db";
import { Finance } from "@xanos/finance/ledger";
import {
  InvoiceModel,
  type InvoiceDocType,
  type InvoiceStatus,
} from "../db";

export type InvoiceLineItem = {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
};

export type InvoiceRow = {
  id: number;
  orgId: number;
  branchId: number;
  customerId: number | null;
  invoiceNumber: string;
  docType: InvoiceDocType;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  items: InvoiceLineItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string | null;
  note: string | null;
  createdAt: string;
};

export const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  draft: { label: "Draft", variant: "outline" },
  sent: { label: "Sent", variant: "secondary" },
  partial: { label: "Partial", variant: "outline" },
  paid: { label: "Paid", variant: "default" },
  overdue: { label: "Overdue", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

export function formatMoney(amount: number, currency = "BDT"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatShortDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function mapInvoice(raw: any): InvoiceRow {
  const cid = extractRelationId(raw.customer);
  const rawItems = Array.isArray(raw.itemsJson)
    ? raw.itemsJson
    : typeof raw.itemsJson === "string"
      ? (() => {
          try {
            const p = JSON.parse(raw.itemsJson);
            return Array.isArray(p) ? p : [];
          } catch {
            return [];
          }
        })()
      : [];
  return {
    id: Number(raw.id),
    orgId: extractRelationId(raw.organization),
    branchId: extractRelationId(raw.branch),
    customerId: cid > 0 ? cid : null,
    invoiceNumber: String(raw.invoiceNumber ?? ""),
    docType: raw.docType === "quotation" ? "quotation" : "invoice",
    customerName: String(raw.customerName ?? "Client"),
    customerEmail: typeof raw.customerEmail === "string" ? raw.customerEmail : null,
    customerPhone: typeof raw.customerPhone === "string" ? raw.customerPhone : null,
    items: rawItems.map((i: any) => ({
      description: String(i.description ?? ""),
      quantity: Number(i.quantity ?? 0),
      unitPrice: Number(i.unitPrice ?? 0),
      total: Number(i.total ?? 0),
    })),
    subtotal: Number(raw.subtotal ?? 0),
    discountAmount: Number(raw.discountAmount ?? 0),
    taxAmount: Number(raw.taxAmount ?? 0),
    totalAmount: Number(raw.totalAmount ?? 0),
    paidAmount: Number(raw.paidAmount ?? 0),
    dueAmount: Number(raw.dueAmount ?? 0),
    status: (raw.status ?? "draft") as InvoiceStatus,
    issueDate: String(raw.issueDate ?? raw.createdAt ?? ""),
    dueDate: raw.dueDate ? String(raw.dueDate) : null,
    note: typeof raw.note === "string" ? raw.note : null,
    createdAt: String(raw.createdAt ?? ""),
  };
}

export function generateDocNumber(docType: InvoiceDocType): string {
  const prefix = docType === "quotation" ? "QT" : "INV";
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `${prefix}-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function fetchInvoices(params: {
  orgId: number;
  branchId?: number | null;
  docType?: InvoiceDocType | "all";
  status?: InvoiceStatus | "all";
}): Promise<InvoiceRow[]> {
  if (!params.orgId) return [];
  const where: Record<string, any> = { organization: params.orgId };
  if (params.branchId) where.branch = params.branchId;
  if (params.docType && params.docType !== "all") where.docType = params.docType;
  if (params.status && params.status !== "all") where.status = params.status;
  const rows = await InvoiceModel.find({ where, order: { id: "desc" }, cache: true });
  return rows.map(mapInvoice);
}

export async function fetchInvoiceCustomers(orgId: number) {
  if (!orgId) return [];
  const rows = await CustomerModel.find({
    where: { organization: orgId },
    select: { id: true, name: true, phone: true, email: true },
    order: { name: "asc" },
    cache: true,
  });
  return rows.map((c: any) => ({
    id: Number(c.id),
    name: String(c.name ?? ""),
    phone: typeof c.phone === "string" ? c.phone : null,
    email: typeof c.email === "string" ? c.email : null,
  }));
}

export async function createInvoice(payload: {
  orgId: number;
  branchId: number;
  customerId: number | null;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  docType: InvoiceDocType;
  items: { description: string; quantity: number; unitPrice: number }[];
  discountAmount: number;
  taxAmount: number;
  paidAmount: number;
  issueDate: string;
  dueDate?: string | null;
  note?: string | null;
  userId: number;
}): Promise<InvoiceRow> {
  const normalizedItems = payload.items
    .filter((i) => i.description.trim())
    .map((i) => ({
      description: i.description.trim(),
      quantity: Math.max(0.01, Number(i.quantity) || 1),
      unitPrice: Math.max(0, Number(i.unitPrice) || 0),
      total: round2((Number(i.quantity) || 1) * (Number(i.unitPrice) || 0)),
    }));
  if (normalizedItems.length === 0) {
    throw new Error("Add at least one line item.");
  }

  const subtotal = round2(normalizedItems.reduce((s, i) => s + i.total, 0));
  const discount = round2(Math.max(0, payload.discountAmount));
  const tax = round2(Math.max(0, payload.taxAmount));
  const totalAmount = round2(Math.max(0, subtotal - discount + tax));
  const paidAmount = round2(Math.min(totalAmount, Math.max(0, payload.paidAmount)));
  const dueAmount = round2(Math.max(0, totalAmount - paidAmount));

  const status: InvoiceStatus =
    payload.docType === "quotation"
      ? "draft"
      : dueAmount <= 0
        ? "paid"
        : paidAmount > 0
          ? "partial"
          : "sent";

  const created = await InvoiceModel.create({
    data: {
      organization: payload.orgId,
      branch: payload.branchId,
      customer: payload.customerId,
      invoiceNumber: generateDocNumber(payload.docType),
      docType: payload.docType,
      customerName: payload.customerName.trim() || "Client",
      customerEmail: payload.customerEmail?.trim() || null,
      customerPhone: payload.customerPhone?.trim() || null,
      itemsJson: normalizedItems,
      subtotal,
      discountAmount: discount,
      taxAmount: tax,
      totalAmount,
      paidAmount,
      dueAmount,
      status,
      issueDate: new Date(payload.issueDate),
      dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
      note: payload.note?.trim() || null,
      createdBy: payload.userId || null,
    },
  });

  const id = Number((created as any)?.id ?? (created as any)?.insertId ?? 0);
  const fresh = id ? await InvoiceModel.findById(id) : created;
  const row = mapInvoice(fresh);
  if (row.docType === "invoice" && row.paidAmount > 0) {
    await Finance.syncPaid({
      orgId: row.orgId,
      branchId: row.branchId,
      sourceApp: "invoices",
      sourceId: row.id,
      sourceRef: row.invoiceNumber,
      targetAmount: row.paidAmount,
      note: `Invoice payment (${row.invoiceNumber})`,
      userId: payload.userId,
    }).catch(() => {});
  }
  return row;
}

export async function recordInvoicePayment(
  inv: InvoiceRow,
  amount: number,
  userId = 0,
): Promise<InvoiceRow> {
  const paid = round2(Math.min(inv.totalAmount, inv.paidAmount + Math.max(0, amount)));
  const due = round2(Math.max(0, inv.totalAmount - paid));
  const status: InvoiceStatus = due <= 0 ? "paid" : paid > 0 ? "partial" : inv.status;
  await InvoiceModel.update({
    where: { id: inv.id },
    data: { paidAmount: paid, dueAmount: due, status },
  });
  const fresh = await InvoiceModel.findById(inv.id);
  const row = mapInvoice(fresh);
  if (row.docType === "invoice") {
    await Finance.syncPaid({
      orgId: row.orgId,
      branchId: row.branchId,
      sourceApp: "invoices",
      sourceId: row.id,
      sourceRef: row.invoiceNumber,
      targetAmount: row.paidAmount,
      note: `Invoice payment (${row.invoiceNumber})`,
      userId,
    }).catch(() => {});
  }
  return row;
}

export async function convertQuotationToInvoice(
  inv: InvoiceRow,
  userId = 0,
): Promise<InvoiceRow> {
  await InvoiceModel.update({
    where: { id: inv.id },
    data: {
      docType: "invoice",
      invoiceNumber: generateDocNumber("invoice"),
      status: inv.dueAmount <= 0 ? "paid" : inv.paidAmount > 0 ? "partial" : "sent",
    },
  });
  const fresh = await InvoiceModel.findById(inv.id);
  const row = mapInvoice(fresh);
  if (row.paidAmount > 0) {
    await Finance.syncPaid({
      orgId: row.orgId,
      branchId: row.branchId,
      sourceApp: "invoices",
      sourceId: row.id,
      sourceRef: row.invoiceNumber,
      targetAmount: row.paidAmount,
      note: `Invoice payment (${row.invoiceNumber})`,
      userId,
    }).catch(() => {});
  }
  return row;
}

export async function deleteInvoice(
  inv: InvoiceRow,
  userId = 0,
): Promise<void> {
  if (inv.docType === "invoice" && inv.paidAmount > 0) {
    await Finance.syncPaid({
      orgId: inv.orgId,
      branchId: inv.branchId,
      sourceApp: "invoices",
      sourceId: inv.id,
      sourceRef: inv.invoiceNumber,
      targetAmount: 0,
      note: `Reversal: invoice ${inv.invoiceNumber} deleted`,
      userId,
    }).catch(() => {});
  }
  await InvoiceModel.delete({ where: { id: inv.id } });
}
