import { BranchModel, UserModel } from "xanos/db";
import { Finance } from "@xanos/finance/ledger";
import {
  SupplierLedgerModel,
  SupplierModel,
  type SupplierLedgerType,
  type SupplierPaymentMethod,
} from "../db";
import {
  mapBranchOption,
  mapSupplierLedgerRow,
  mapSupplierRow,
  type BranchOption,
  type SupplierLedgerRow,
  type SupplierRow,
  type UserSummary,
} from "./supplierUtils";

export type SupplierMetaBundle = {
  branches: BranchOption[];
  users: UserSummary[];
  totalSuppliers: number;
  activeCount: number;
  withPayableCount: number;
  totalPayableDue: number;
  totalPurchased: number;
  totalPaid: number;
};

export const EMPTY_SUPPLIER_META: SupplierMetaBundle = {
  branches: [],
  users: [],
  totalSuppliers: 0,
  activeCount: 0,
  withPayableCount: 0,
  totalPayableDue: 0,
  totalPurchased: 0,
  totalPaid: 0,
};

export async function fetchSuppliersMeta(
  orgId: number,
): Promise<SupplierMetaBundle> {
  if (!orgId) return EMPTY_SUPPLIER_META;

  const [branchesRaw, usersRaw, suppliersRaw] = await Promise.all([
    BranchModel.find({
      where: { organization: orgId, status: "active" },
      order: { isMain: "desc", name: "asc" },
    }),
    UserModel.find({
      select: { id: true, name: true, email: true },
      order: { id: "asc" },
    }),
    SupplierModel.find({
      where: { organization: orgId },
      select: {
        id: true,
        status: true,
        payableBalance: true,
        totalPurchased: true,
        totalPaid: true,
      },
    }),
  ]);

  let activeCount = 0;
  let withPayableCount = 0;
  let totalPayableDue = 0;
  let totalPurchased = 0;
  let totalPaid = 0;

  for (const s of suppliersRaw) {
    if (s.status === "active") activeCount++;
    const payable = Number(s.payableBalance ?? 0);
    if (payable > 0) {
      withPayableCount++;
      totalPayableDue += payable;
    }
    totalPurchased += Number(s.totalPurchased ?? 0);
    totalPaid += Number(s.totalPaid ?? 0);
  }

  return {
    branches: branchesRaw.map(mapBranchOption),
    users: usersRaw.map((u) => ({
      id: Number(u.id),
      name: String(u.name ?? "User"),
      email: String(u.email ?? ""),
    })),
    totalSuppliers: suppliersRaw.length,
    activeCount,
    withPayableCount,
    totalPayableDue: Number(totalPayableDue.toFixed(2)),
    totalPurchased: Number(totalPurchased.toFixed(2)),
    totalPaid: Number(totalPaid.toFixed(2)),
  };
}

export type SupplierSortField =
  | "id"
  | "name"
  | "payableBalance"
  | "totalPurchased"
  | "leadTimeDays"
  | "status";

export type PaginatedSuppliersResult = {
  suppliers: SupplierRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_SUPPLIERS: PaginatedSuppliersResult = {
  suppliers: [],
  total: 0,
  page: 1,
  pages: 1,
};

function buildSupplierWhere({
  orgId,
  statusTab,
  termsFilter,
  searchQuery,
}: {
  orgId: number;
  statusTab: string;
  termsFilter: string;
  searchQuery: string;
}) {
  const where: Record<string, any> = { organization: orgId };

  if (statusTab === "payable_due") {
    where.payableBalance = { gt: 0 };
  } else if (statusTab === "active" || statusTab === "inactive") {
    where.status = statusTab;
  }

  if (termsFilter !== "all") {
    where.paymentTerms = termsFilter;
  }

  const needle = searchQuery.trim();
  if (needle) {
    where.OR = [
      { name: { contains: needle } },
      { contactPerson: { contains: needle } },
      { phone: { contains: needle } },
      { email: { contains: needle } },
      { code: { contains: needle } },
      { city: { contains: needle } },
    ];
  }

  return where;
}

export async function fetchPaginatedSuppliers({
  orgId,
  page,
  pageSize,
  statusTab,
  termsFilter,
  searchQuery,
  sortField = "id",
  sortDirection = "desc",
}: {
  orgId: number;
  page: number;
  pageSize: number;
  statusTab: string;
  termsFilter: string;
  searchQuery: string;
  sortField?: SupplierSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedSuppliersResult> {
  if (!orgId) return EMPTY_PAGINATED_SUPPLIERS;

  const where = buildSupplierWhere({
    orgId,
    statusTab,
    termsFilter,
    searchQuery,
  });

  const paged = await SupplierModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page,
    perpage: pageSize,
  });

  return {
    suppliers: paged.results.map(mapSupplierRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}

export type SupplierExportFormat = "csv" | "tsv" | "json" | "ndjson" | "sql";

export async function exportSuppliers({
  orgId,
  orgName,
  format,
  statusTab,
  termsFilter,
  searchQuery,
}: {
  orgId: number;
  orgName: string;
  format: SupplierExportFormat;
  statusTab: string;
  termsFilter: string;
  searchQuery: string;
}) {
  const where = buildSupplierWhere({
    orgId,
    statusTab,
    termsFilter,
    searchQuery,
  });
  const safeSlug = orgName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return SupplierModel.export({
    where,
    select: {
      id: true,
      code: true,
      name: true,
      contactPerson: true,
      phone: true,
      email: true,
      city: true,
      paymentTerms: true,
      leadTimeDays: true,
      payableBalance: true,
      totalPurchased: true,
      totalPaid: true,
      status: true,
      createdAt: true,
    },
    headers: {
      id: "ID",
      code: "Code",
      name: "Supplier Name",
      contactPerson: "Contact Person",
      phone: "Phone",
      email: "Email",
      city: "City",
      paymentTerms: "Terms",
      leadTimeDays: "Lead Days",
      payableBalance: "Payable Due",
      totalPurchased: "Total Purchased",
      totalPaid: "Total Paid",
      status: "Status",
      createdAt: "Created At",
    },
    order: { id: "desc" },
    format,
    bom: format === "csv",
    pretty: format === "json",
    filename: `${safeSlug || "suppliers"}-directory.${format}`,
    trigger: true,
  });
}

export async function fetchSupplierLedgerEntries(
  orgId: number,
  supplierId: number,
): Promise<SupplierLedgerRow[]> {
  if (!orgId || !supplierId) return [];
  const rows = await SupplierLedgerModel.find({
    where: { organization: orgId, supplier: supplierId },
    order: { id: "desc" },
    limit: 30,
  });
  return rows.map(mapSupplierLedgerRow);
}

export async function adjustSupplierPayable({
  orgId,
  branchId,
  supplierId,
  userId,
  type,
  amount,
  paymentMethod = "bank",
  referenceCode,
  note,
}: {
  orgId: number;
  branchId?: number | null;
  supplierId: number;
  userId: number;
  type: SupplierLedgerType;
  amount: number;
  paymentMethod?: SupplierPaymentMethod;
  referenceCode?: string | null;
  note?: string | null;
}): Promise<SupplierRow> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Amount must be greater than 0.");
  }

  const existingRaw = await SupplierModel.findById(supplierId);
  if (!existingRaw) {
    throw new Error("Supplier not found.");
  }

  const payableBefore = Number(existingRaw.payableBalance ?? 0);
  const totalPurchasedBefore = Number(existingRaw.totalPurchased ?? 0);
  const totalPaidBefore = Number(existingRaw.totalPaid ?? 0);
  const roundedAmount = Number(amount.toFixed(2));

  let payableAfter = payableBefore;
  let totalPurchasedAfter = totalPurchasedBefore;
  let totalPaidAfter = totalPaidBefore;
  let nextLastPurchaseAt = existingRaw.lastPurchaseAt ?? null;

  if (type === "purchase_bill") {
    payableAfter = Number((payableBefore + roundedAmount).toFixed(2));
    totalPurchasedAfter = Number(
      (totalPurchasedBefore + roundedAmount).toFixed(2),
    );
    nextLastPurchaseAt = new Date();
  } else if (type === "payment_made") {
    payableAfter = Number((payableBefore - roundedAmount).toFixed(2));
    totalPaidAfter = Number((totalPaidBefore + roundedAmount).toFixed(2));
  } else if (type === "credit_note" || type === "adjustment") {
    payableAfter = Number((payableBefore - roundedAmount).toFixed(2));
  }

  await SupplierModel.update({
    where: { id: supplierId },
    data: {
      payableBalance: payableAfter,
      totalPurchased: totalPurchasedAfter,
      totalPaid: totalPaidAfter,
      lastPurchaseAt: nextLastPurchaseAt,
    },
  });

  await SupplierLedgerModel.create({
    data: {
      organization: orgId,
      branch: branchId || null,
      supplier: supplierId,
      type,
      amount: roundedAmount,
      payableBefore,
      payableAfter,
      paymentMethod,
      referenceCode: referenceCode?.trim() || null,
      note: note?.trim() || null,
      createdBy: userId || null,
    },
  });

  if (type === "payment_made" && branchId && branchId > 0) {
    await Finance.recordOut({
      orgId,
      branchId,
      sourceApp: "suppliers",
      sourceId: supplierId,
      sourceRef: referenceCode?.trim() || `SUP-${supplierId}`,
      amount: roundedAmount,
      paymentMethod,
      note: note?.trim() || `Supplier payment made`,
      userId,
    }).catch(() => {});
  }

  const fresh = await SupplierModel.findById(supplierId);
  return mapSupplierRow(
    fresh ?? {
      ...existingRaw,
      payableBalance: payableAfter,
      totalPurchased: totalPurchasedAfter,
      totalPaid: totalPaidAfter,
    },
  );
}

export async function fetchAllOrgSuppliersSummary(
  orgId: number,
): Promise<SupplierRow[]> {
  if (!orgId) return [];
  const rows = await SupplierModel.find({
    where: { organization: orgId },
    order: { name: "asc" },
  });
  return rows.map(mapSupplierRow);
}

export type PaginatedSupplierLedgerResult = {
  entries: SupplierLedgerRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_SUPPLIER_LEDGER: PaginatedSupplierLedgerResult = {
  entries: [],
  total: 0,
  page: 1,
  pages: 1,
};

export async function fetchPaginatedSupplierLedger({
  orgId,
  page,
  pageSize,
  typeFilter,
  supplierFilter,
  searchQuery,
}: {
  orgId: number;
  page: number;
  pageSize: number;
  typeFilter: string;
  supplierFilter: string;
  searchQuery: string;
}): Promise<PaginatedSupplierLedgerResult> {
  if (!orgId) return EMPTY_PAGINATED_SUPPLIER_LEDGER;

  const where: Record<string, any> = { organization: orgId };
  if (typeFilter !== "all") {
    where.type = typeFilter;
  }
  if (supplierFilter !== "all") {
    where.supplier = Number(supplierFilter);
  }
  const needle = searchQuery.trim();
  if (needle) {
    const matched = await SupplierModel.find({
      where: {
        organization: orgId,
        OR: [
          { name: { contains: needle } },
          { contactPerson: { contains: needle } },
          { phone: { contains: needle } },
          { code: { contains: needle } },
        ],
      },
      select: { id: true },
    });
    const matchedIds = matched.map((s) => Number(s.id));
    if (matchedIds.length > 0) {
      where.OR = [
        { referenceCode: { contains: needle } },
        { note: { contains: needle } },
        { supplier: { in: matchedIds } },
      ];
    } else {
      where.OR = [
        { referenceCode: { contains: needle } },
        { note: { contains: needle } },
      ];
    }
  }

  const paged = await SupplierLedgerModel.paginate({
    where,
    order: { id: "desc" },
    page,
    perpage: pageSize,
  });

  return {
    entries: paged.results.map(mapSupplierLedgerRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}
