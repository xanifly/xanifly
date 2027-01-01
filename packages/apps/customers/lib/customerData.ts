import { BranchModel, UserModel } from "xanos/db";
import { Finance } from "@xanos/finance/ledger";
import {
  CustomerLedgerModel,
  CustomerModel,
  type CustomerLedgerType,
  type CustomerPaymentMethod,
  type CustomerReferenceType,
} from "../db";
import {
  mapBranchOption,
  mapCustomerLedgerRow,
  mapCustomerRow,
  type BranchOption,
  type CustomerLedgerRow,
  type CustomerRow,
  type UserSummary,
} from "./customerUtils";

export type CustomerMetaBundle = {
  branches: BranchOption[];
  users: UserSummary[];
  totalCustomers: number;
  withDueCount: number;
  totalDueReceivable: number;
  totalStoreCredit: number;
  totalLoyaltyPoints: number;
  vipAndWholesaleCount: number;
};

export const EMPTY_CUSTOMER_META: CustomerMetaBundle = {
  branches: [],
  users: [],
  totalCustomers: 0,
  withDueCount: 0,
  totalDueReceivable: 0,
  totalStoreCredit: 0,
  totalLoyaltyPoints: 0,
  vipAndWholesaleCount: 0,
};

export async function fetchCustomersMeta(
  orgId: number,
): Promise<CustomerMetaBundle> {
  if (!orgId) return EMPTY_CUSTOMER_META;

  const [branchesRaw, usersRaw, customersRaw] = await Promise.all([
    BranchModel.find({
      where: { organization: orgId, status: "active" },
      order: { isMain: "desc", name: "asc" },
    }),
    UserModel.find({
      select: { id: true, name: true, email: true },
      order: { id: "asc" },
    }),
    CustomerModel.find({
      where: { organization: orgId },
      select: {
        id: true,
        dueBalance: true,
        loyaltyPoints: true,
        customerType: true,
      },
    }),
  ]);

  let withDueCount = 0;
  let totalDueReceivable = 0;
  let totalStoreCredit = 0;
  let totalLoyaltyPoints = 0;
  let vipAndWholesaleCount = 0;

  for (const c of customersRaw) {
    const due = Number(c.dueBalance ?? 0);
    const pts = Number(c.loyaltyPoints ?? 0);
    if (due > 0) {
      withDueCount++;
      totalDueReceivable += due;
    } else if (due < 0) {
      totalStoreCredit += Math.abs(due);
    }
    if (pts > 0) totalLoyaltyPoints += pts;
    if (c.customerType === "vip" || c.customerType === "wholesale") {
      vipAndWholesaleCount++;
    }
  }

  return {
    branches: branchesRaw.map(mapBranchOption),
    users: usersRaw.map((u) => ({
      id: Number(u.id),
      name: String(u.name ?? "User"),
      email: String(u.email ?? ""),
    })),
    totalCustomers: customersRaw.length,
    withDueCount,
    totalDueReceivable: Number(totalDueReceivable.toFixed(2)),
    totalStoreCredit: Number(totalStoreCredit.toFixed(2)),
    totalLoyaltyPoints: Number(totalLoyaltyPoints.toFixed(2)),
    vipAndWholesaleCount,
  };
}

export type CustomerSortField =
  | "id"
  | "name"
  | "dueBalance"
  | "totalSpent"
  | "loyaltyPoints"
  | "status";

export type PaginatedCustomersResult = {
  customers: CustomerRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_CUSTOMERS: PaginatedCustomersResult = {
  customers: [],
  total: 0,
  page: 1,
  pages: 1,
};

function buildCustomerWhere({
  orgId,
  statusTab,
  typeFilter,
  searchQuery,
}: {
  orgId: number;
  statusTab: string;
  typeFilter: string;
  searchQuery: string;
}) {
  const where: Record<string, any> = { organization: orgId };

  if (statusTab === "with_due") {
    where.dueBalance = { gt: 0 };
  } else if (
    statusTab === "active" ||
    statusTab === "blocked" ||
    statusTab === "inactive"
  ) {
    where.status = statusTab;
  }

  if (
    typeFilter === "retail" ||
    typeFilter === "wholesale" ||
    typeFilter === "vip"
  ) {
    where.customerType = typeFilter;
  }

  const needle = searchQuery.trim();
  if (needle) {
    where.OR = [
      { name: { contains: needle } },
      { phone: { contains: needle } },
      { email: { contains: needle } },
      { code: { contains: needle } },
      { company: { contains: needle } },
      { city: { contains: needle } },
    ];
  }

  return where;
}

export async function fetchPaginatedCustomers({
  orgId,
  page,
  pageSize,
  statusTab,
  typeFilter,
  searchQuery,
  sortField = "id",
  sortDirection = "desc",
}: {
  orgId: number;
  page: number;
  pageSize: number;
  statusTab: string;
  typeFilter: string;
  searchQuery: string;
  sortField?: CustomerSortField;
  sortDirection?: "asc" | "desc";
}): Promise<PaginatedCustomersResult> {
  if (!orgId) return EMPTY_PAGINATED_CUSTOMERS;

  const where = buildCustomerWhere({
    orgId,
    statusTab,
    typeFilter,
    searchQuery,
  });

  const paged = await CustomerModel.paginate({
    where,
    order: { [sortField]: sortDirection },
    page,
    perpage: pageSize,
  });

  return {
    customers: paged.results.map(mapCustomerRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}

export type CustomerExportFormat = "csv" | "tsv" | "json" | "ndjson" | "sql";

export async function exportCustomers({
  orgId,
  orgName,
  format,
  statusTab,
  typeFilter,
  searchQuery,
}: {
  orgId: number;
  orgName: string;
  format: CustomerExportFormat;
  statusTab: string;
  typeFilter: string;
  searchQuery: string;
}) {
  const where = buildCustomerWhere({
    orgId,
    statusTab,
    typeFilter,
    searchQuery,
  });
  const safeSlug = orgName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return CustomerModel.export({
    where,
    select: {
      id: true,
      code: true,
      name: true,
      phone: true,
      email: true,
      company: true,
      customerType: true,
      city: true,
      dueBalance: true,
      loyaltyPoints: true,
      totalSpent: true,
      ordersCount: true,
      status: true,
      createdAt: true,
    },
    headers: {
      id: "ID",
      code: "Code",
      name: "Name",
      phone: "Phone",
      email: "Email",
      company: "Company",
      customerType: "Segment",
      city: "City",
      dueBalance: "Due Balance",
      loyaltyPoints: "Loyalty Points",
      totalSpent: "Total Spent",
      ordersCount: "Orders",
      status: "Status",
      createdAt: "Created At",
    },
    order: { id: "desc" },
    format,
    bom: format === "csv",
    pretty: format === "json",
    filename: `${safeSlug || "customers"}-directory.${format}`,
    trigger: true,
  });
}

export async function fetchCustomerLedgerEntries(
  orgId: number,
  customerId: number,
): Promise<CustomerLedgerRow[]> {
  if (!orgId || !customerId) return [];
  const rows = await CustomerLedgerModel.find({
    where: { organization: orgId, customer: customerId },
    order: { id: "desc" },
    limit: 30,
  });
  return rows.map(mapCustomerLedgerRow);
}

export async function adjustCustomerBalance({
  orgId,
  branchId,
  customerId,
  userId,
  type,
  amount,
  paymentMethod = "cash",
  referenceType = "manual",
  referenceId = null,
  referenceCode,
  note,
}: {
  orgId: number;
  branchId?: number | null;
  customerId: number;
  userId: number;
  type: CustomerLedgerType;
  amount: number;
  paymentMethod?: CustomerPaymentMethod;
  referenceType?: CustomerReferenceType;
  referenceId?: number | null;
  referenceCode?: string | null;
  note?: string | null;
}): Promise<CustomerRow> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Amount must be greater than 0.");
  }

  const existingRaw = await CustomerModel.findById(customerId);
  if (!existingRaw) {
    throw new Error("Customer not found.");
  }

  const dueBefore = Number(existingRaw.dueBalance ?? 0);
  const pointsBefore = Number(existingRaw.loyaltyPoints ?? 0);
  const roundedAmount = Number(amount.toFixed(2));

  let dueAfter = dueBefore;
  let pointsAfter = pointsBefore;

  if (type === "sale_due" || type === "credit_used") {
    dueAfter = Number((dueBefore + roundedAmount).toFixed(2));
  } else if (type === "payment_received" || type === "store_credit") {
    dueAfter = Number((dueBefore - roundedAmount).toFixed(2));
  } else if (type === "points_earned") {
    pointsAfter = Number((pointsBefore + roundedAmount).toFixed(2));
  } else if (type === "points_redeemed") {
    if (roundedAmount > pointsBefore) {
      throw new Error(
        `Insufficient loyalty points (${pointsBefore} available).`,
      );
    }
    pointsAfter = Number((pointsBefore - roundedAmount).toFixed(2));
  } else if (type === "adjustment") {
    dueAfter = Number((dueBefore - roundedAmount).toFixed(2));
  }

  await CustomerModel.update({
    where: { id: customerId },
    data: {
      dueBalance: dueAfter,
      loyaltyPoints: pointsAfter,
    },
  });

  await CustomerLedgerModel.create({
    data: {
      organization: orgId,
      branch: branchId || null,
      customer: customerId,
      type,
      amount: roundedAmount,
      dueBefore,
      dueAfter,
      pointsBefore,
      pointsAfter,
      paymentMethod,
      referenceType,
      referenceId,
      referenceCode: referenceCode?.trim() || null,
      note: note?.trim() || null,
      createdBy: userId || null,
    },
  });

  if (
    type === "payment_received" &&
    referenceType === "manual" &&
    branchId &&
    branchId > 0
  ) {
    await Finance.recordIn({
      orgId,
      branchId,
      sourceApp: "customers",
      sourceId: customerId,
      sourceRef: referenceCode?.trim() || `CUST-${customerId}`,
      amount: roundedAmount,
      paymentMethod,
      note: note?.trim() || `Customer payment received`,
      userId,
    }).catch(() => {});
  }

  const fresh = await CustomerModel.findById(customerId);
  return mapCustomerRow(
    fresh ?? { ...existingRaw, dueBalance: dueAfter, loyaltyPoints: pointsAfter },
  );
}

export type PaginatedLedgerResult = {
  entries: CustomerLedgerRow[];
  total: number;
  page: number;
  pages: number;
};

export const EMPTY_PAGINATED_LEDGER: PaginatedLedgerResult = {
  entries: [],
  total: 0,
  page: 1,
  pages: 1,
};

export async function fetchAllOrgCustomersSummary(
  orgId: number,
): Promise<CustomerRow[]> {
  if (!orgId) return [];
  const rows = await CustomerModel.find({
    where: { organization: orgId },
    order: { name: "asc" },
  });
  return rows.map(mapCustomerRow);
}

export async function fetchPaginatedCustomerLedger({
  orgId,
  page,
  pageSize,
  typeFilter,
  customerFilter,
  searchQuery,
}: {
  orgId: number;
  page: number;
  pageSize: number;
  typeFilter: string;
  customerFilter: string;
  searchQuery: string;
}): Promise<PaginatedLedgerResult> {
  if (!orgId) return EMPTY_PAGINATED_LEDGER;

  const where: Record<string, any> = { organization: orgId };
  if (typeFilter !== "all") {
    where.type = typeFilter;
  }
  if (customerFilter !== "all") {
    where.customer = Number(customerFilter);
  }
  const needle = searchQuery.trim();
  if (needle) {
    const matchedCustomers = await CustomerModel.find({
      where: {
        organization: orgId,
        OR: [
          { name: { contains: needle } },
          { phone: { contains: needle } },
          { code: { contains: needle } },
        ],
      },
      select: { id: true },
    });
    const matchedIds = matchedCustomers.map((c) => Number(c.id));
    if (matchedIds.length > 0) {
      where.OR = [
        { referenceCode: { contains: needle } },
        { note: { contains: needle } },
        { customer: { in: matchedIds } },
      ];
    } else {
      where.OR = [
        { referenceCode: { contains: needle } },
        { note: { contains: needle } },
      ];
    }
  }

  const paged = await CustomerLedgerModel.paginate({
    where,
    order: { id: "desc" },
    page,
    perpage: pageSize,
  });

  return {
    entries: paged.results.map(mapCustomerLedgerRow),
    total: paged.total,
    page: paged.page,
    pages: paged.pages,
  };
}
