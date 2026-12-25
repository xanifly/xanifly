import { FileText } from "lucide-react";
import type { AppConfig } from "xanos";
import { InvoicesDocs } from "./docs";
import { invoiceDrawers } from "./drawers";
import { invoicesPermission } from "./permission";
import { invoiceWidgets } from "./widgets";
import { InvoiceModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "invoices",
  name: "Invoices",
  description: "B2B invoices, quotations, payment tracking, and printable billing.",
  icon: FileText,
  color: "#0ea5e9",
  category: "finance",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "wholesale_distribution",
    "professional_services",
    "education_training",
    "construction_real_estate",
    "manufacturing_production",
    "health_beauty",
    "electronics_tech",
    "other",
  ],
  order: 60,
  appdocs: InvoicesDocs,
  onUninstall: {
    message:
      "Uninstalling Invoices will permanently delete all invoices and quotations.",
    callback() {},
  },
  permissions: invoicesPermission,
  widgets: invoiceWidgets,
  drawers: invoiceDrawers,
  ai: {
    models: {
      InvoiceModel,
    },
    navigate: [
      { name: "invoices_overview", url: "/invoices", description: "Invoices overview" },
      { name: "invoices_list", url: "/invoices/list", description: "All invoices and quotations list" },
    ],
    actions: [
      { name: "create_invoice", description: "Open the New Invoice / Quotation creation drawer.", drawer: "invoices:create" },
      { name: "view_invoice", description: "Open the Invoice details drawer.", drawer: "invoices:view" },
    ],
    system: [
      {
        title: "Customer Invoices",
        scope: "customer",
        prompt: `
- When a customer asks to see or check their invoice or quotation, call \`invoices.get_my_invoice\` using their \`invoiceNumber\`, phone, or name from \`CURRENT CUSTOMER\`.
- Share the invoice number, status, items summary, total, paid, and due amount returned by the tool. If nothing is found, ask politely for their invoice number or phone number.
        `.trim(),
      },
      {
        title: "Invoice Reporting",
        scope: "workspace",
        prompt: `
- Prefer \`invoices.summary\` for paid, unpaid, partial, overdue invoice totals and receivables.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "invoices.get_my_invoice",
        description:
          "Look up a customer's invoice or quotation by invoice number (e.g. INV-...), phone number, or customer name.",
        scope: "customer",
        parameters: {
          type: "object",
          properties: {
            invoiceNumber: { type: "string", description: "Exact or partial invoice number." },
            phone: { type: "string", description: "Customer phone number." },
            name: { type: "string", description: "Customer name fallback." },
          },
        },
        async execute(args, ctx) {
          const invoiceNumber = String(args.invoiceNumber ?? "").trim();
          const phone = String(args.phone ?? "").trim();
          const name = String(args.name ?? "").trim();
          if (!invoiceNumber && !phone && !name) {
            return { ok: false, message: "Invoice number, phone, or name is required." };
          }
          const orFilters: Array<Record<string, any>> = [];
          if (invoiceNumber) {
            orFilters.push({ invoiceNumber: { contains: invoiceNumber, mode: "insensitive" } });
          }
          if (phone) {
            orFilters.push({ customerPhone: { contains: phone } });
          }
          if (name && name.toLowerCase() !== "unknown") {
            orFilters.push({ customerName: { contains: name, mode: "insensitive" } });
          }
          const rows = await InvoiceModel.find({
            where: { organization: ctx.orgId, OR: orFilters },
            select: {
              invoiceNumber: true,
              docType: true,
              customerName: true,
              customerPhone: true,
              itemsJson: true,
              subtotal: true,
              discountAmount: true,
              taxAmount: true,
              totalAmount: true,
              paidAmount: true,
              dueAmount: true,
              status: true,
              issueDate: true,
              dueDate: true,
            },
            order: { id: "desc" },
            limit: { take: 5, skip: 0 },
          });
          const list = Array.isArray(rows) ? rows : [];
          if (list.length === 0) {
            return { ok: true, message: "No matching invoice found.", data: [] };
          }
          return {
            ok: true,
            message: `Found ${list.length} invoice(s).`,
            data: list,
          };
        },
      },
      {
        name: "invoices.summary",
        description:
          "Get exact organization-wide invoice totals: counts by status (draft, sent, partial, paid, overdue), total billed, paid, and due amounts.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const orgWhere = { organization: ctx.orgId, docType: "invoice" as const };
          const [
            total,
            draftCount,
            sentCount,
            partialCount,
            paidCount,
            overdueCount,
            totalBilled,
            totalPaid,
            totalDue,
          ] = await Promise.all([
            InvoiceModel.count(orgWhere),
            InvoiceModel.count({ ...orgWhere, status: "draft" }),
            InvoiceModel.count({ ...orgWhere, status: "sent" }),
            InvoiceModel.count({ ...orgWhere, status: "partial" }),
            InvoiceModel.count({ ...orgWhere, status: "paid" }),
            InvoiceModel.count({ ...orgWhere, status: "overdue" }),
            InvoiceModel.sum("totalAmount", { ...orgWhere, status: { notIn: ["cancelled"] } }),
            InvoiceModel.sum("paidAmount", { ...orgWhere, status: { notIn: ["cancelled"] } }),
            InvoiceModel.sum("dueAmount", { ...orgWhere, status: { notIn: ["cancelled", "paid"] } }),
          ]);
          const data = {
            total: Number(total ?? 0),
            byStatus: {
              draft: Number(draftCount ?? 0),
              sent: Number(sentCount ?? 0),
              partial: Number(partialCount ?? 0),
              paid: Number(paidCount ?? 0),
              overdue: Number(overdueCount ?? 0),
            },
            totalBilled: Number(totalBilled ?? 0),
            totalPaid: Number(totalPaid ?? 0),
            totalDue: Number(totalDue ?? 0),
          };
          return {
            ok: true,
            message: `Invoices: ${data.total} (Overdue: ${data.byStatus.overdue}, Due: ${data.totalDue}).`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
