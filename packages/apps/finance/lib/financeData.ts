import { extractRelationId } from "xanos";
import {
  FinanceAccountModel,
  FinanceCategoryModel,
  FinanceTransactionModel,
  type FinanceAccountType,
  type FinanceCategoryType,
  type FinanceTransactionType,
} from "../db";
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  toYmd,
  type FinanceAccountRow,
  type FinanceCategoryRow,
  type FinanceTransactionRow,
} from "./financeUtils";

export type FinanceMetaBundle = {
  accounts: FinanceAccountRow[];
  categories: FinanceCategoryRow[];
};

export const EMPTY_FINANCE_META: FinanceMetaBundle = {
  accounts: [],
  categories: [],
};

function mapAccount(raw: any): FinanceAccountRow {
  return {
    id: Number(raw.id),
    orgId: extractRelationId(raw.organization),
    name: String(raw.name ?? ""),
    logo: typeof raw.logo === "string" && raw.logo.trim() ? raw.logo.trim() : null,
    type: (raw.type === "bank" || raw.type === "mfs" ? raw.type : "cash") as FinanceAccountType,
    accountNumber: typeof raw.accountNumber === "string" ? raw.accountNumber : null,
    openingBalance: Number(raw.openingBalance ?? 0),
    currentBalance: Number(raw.currentBalance ?? 0),
    isDefault: Boolean(raw.isDefault),
    note: typeof raw.note === "string" ? raw.note : null,
    status: raw.status === "inactive" ? "inactive" : "active",
    createdAt: String(raw.createdAt ?? ""),
  };
}

function mapCategory(raw: any): FinanceCategoryRow {
  return {
    id: Number(raw.id),
    orgId: extractRelationId(raw.organization),
    name: String(raw.name ?? ""),
    type: raw.type === "income" ? "income" : "expense",
    color: typeof raw.color === "string" ? raw.color : null,
    icon: typeof raw.icon === "string" ? raw.icon : null,
    status: raw.status === "inactive" ? "inactive" : "active",
    createdAt: String(raw.createdAt ?? ""),
  };
}

function toIsoDateTime(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === "string" && value.trim()) {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    return trimmed;
  }
  return "";
}

function mapTransaction(raw: any): FinanceTransactionRow {
  const toAcc = extractRelationId(raw.toAccount);
  const cat = extractRelationId(raw.category);
  const createdBy = extractRelationId(raw.createdBy);
  return {
    id: Number(raw.id),
    orgId: extractRelationId(raw.organization),
    branchId: extractRelationId(raw.branch),
    accountId: extractRelationId(raw.account),
    toAccountId: toAcc > 0 ? toAcc : null,
    categoryId: cat > 0 ? cat : null,
    type: (raw.type === "income" || raw.type === "transfer" ? raw.type : "expense") as FinanceTransactionType,
    sourceApp: typeof raw.sourceApp === "string" && raw.sourceApp.trim() ? raw.sourceApp.trim() : null,
    sourceId: raw.sourceId != null ? Number(raw.sourceId) : null,
    sourceRef: typeof raw.sourceRef === "string" && raw.sourceRef.trim() ? raw.sourceRef.trim() : null,
    paymentMethod: typeof raw.paymentMethod === "string" && raw.paymentMethod.trim() ? raw.paymentMethod.trim() : null,
    amount: Number(raw.amount ?? 0),
    reference: typeof raw.reference === "string" ? raw.reference : null,
    note: typeof raw.note === "string" ? raw.note : null,
    occurredAt: toIsoDateTime(raw.occurredAt ?? raw.createdAt),
    createdBy: createdBy > 0 ? createdBy : null,
    createdAt: toIsoDateTime(raw.createdAt),
  };
}

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

export async function ensureDefaultFinanceSetup(orgId: number): Promise<void> {
  if (!orgId) return;
  const [accountCount, categoryCount] = await Promise.all([
    FinanceAccountModel.count({ organization: orgId }),
    FinanceCategoryModel.count({ organization: orgId }),
  ]);

  if (accountCount === 0) {
    await FinanceAccountModel.create({
      data: {
        organization: orgId,
        name: "Cash Drawer",
        type: "cash",
        openingBalance: 0,
        currentBalance: 0,
        isDefault: true,
        status: "active",
      },
    });
  }

  if (categoryCount === 0) {
    for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
      await FinanceCategoryModel.create({
        data: {
          organization: orgId,
          name: cat.name,
          type: "expense",
          color: cat.color,
          icon: cat.icon,
          status: "active",
        },
      });
    }
    for (const cat of DEFAULT_INCOME_CATEGORIES) {
      await FinanceCategoryModel.create({
        data: {
          organization: orgId,
          name: cat.name,
          type: "income",
          color: cat.color,
          icon: cat.icon,
          status: "active",
        },
      });
    }
  }
}

export async function fetchFinanceMeta(orgId: number): Promise<FinanceMetaBundle> {
  if (!orgId) return EMPTY_FINANCE_META;
  await ensureDefaultFinanceSetup(orgId);
  const [accountsRaw, categoriesRaw] = await Promise.all([
    FinanceAccountModel.find({
      where: { organization: orgId },
      order: { isDefault: "desc", id: "asc" },
      cache: true,
    }),
    FinanceCategoryModel.find({
      where: { organization: orgId },
      order: { type: "asc", name: "asc" },
      cache: true,
    }),
  ]);
  return {
    accounts: accountsRaw.map(mapAccount),
    categories: categoriesRaw.map(mapCategory),
  };
}

export async function fetchFinanceTransactions(params: {
  orgId: number;
  branchId?: number | null;
  type?: FinanceTransactionType | "all";
  from?: string;
  to?: string;
  limit?: number;
}): Promise<FinanceTransactionRow[]> {
  if (!params.orgId) return [];
  const where: Record<string, any> = { organization: params.orgId };
  if (params.branchId) where.branch = params.branchId;
  if (params.type && params.type !== "all") where.type = params.type;
  if (params.from && params.to) {
    where.occurredAt = {
      gte: new Date(`${params.from}T00:00:00`),
      lte: new Date(`${params.to}T23:59:59.999`),
    };
  }

  const rows = await FinanceTransactionModel.find({
    where,
    order: { occurredAt: "desc", id: "desc" },
    ...(params.limit ? { limit: { take: params.limit } } : {}),
  });
  return rows.map(mapTransaction);
}

/**
 * Returns daily ending balances for each account over the last `days` days,
 * derived backwards from each account's currentBalance so the final point
 * always matches the exact live balance.
 */
export async function fetchAccountBalanceHistory(
  orgId: number,
  accounts: FinanceAccountRow[],
  days = 14,
): Promise<Record<number, number[]>> {
  const result: Record<number, number[]> = {};
  if (!orgId || accounts.length === 0) return result;

  const safeDays = Math.max(7, Math.min(90, days));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - (safeDays - 1));

  const dayKeys: string[] = [];
  for (let i = 0; i < safeDays; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dayKeys.push(toYmd(d));
  }

  const fromDate = new Date(start);
  fromDate.setHours(0, 0, 0, 0);
  const toDate = new Date(today);
  toDate.setHours(23, 59, 59, 999);

  const txs = await FinanceTransactionModel.find({
    where: {
      organization: orgId,
      occurredAt: { gte: fromDate, lte: toDate },
    },
    order: { occurredAt: "asc", id: "asc" },
  });

  // Map accountId -> dayKey -> net balance delta on that day
  const deltasByAcc = new Map<number, Map<string, number>>();
  const addDelta = (accId: number, dayKey: string, delta: number) => {
    if (!accId || !delta) return;
    let dayMap = deltasByAcc.get(accId);
    if (!dayMap) {
      dayMap = new Map();
      deltasByAcc.set(accId, dayMap);
    }
    dayMap.set(dayKey, (dayMap.get(dayKey) ?? 0) + delta);
  };

  for (const raw of txs) {
    const accId = extractRelationId(raw.account);
    const toAccId = extractRelationId(raw.toAccount);
    const amount = Number(raw.amount ?? 0);
    if (!amount) continue;
    const rawOccurred: unknown = raw.occurredAt ?? raw.createdAt;
    let dayKey = "";
    if (rawOccurred instanceof Date && !Number.isNaN(rawOccurred.getTime())) {
      dayKey = toYmd(rawOccurred);
    } else if (typeof rawOccurred === "string" && rawOccurred.length >= 10) {
      if (/^\d{4}-\d{2}-\d{2}/.test(rawOccurred)) {
        dayKey = rawOccurred.slice(0, 10);
      } else {
        const parsed = new Date(rawOccurred);
        if (!Number.isNaN(parsed.getTime())) dayKey = toYmd(parsed);
      }
    }
    if (!dayKey) continue;

    if (raw.type === "income") {
      addDelta(accId, dayKey, amount);
    } else if (raw.type === "expense") {
      addDelta(accId, dayKey, -amount);
    } else if (raw.type === "transfer") {
      addDelta(accId, dayKey, -amount);
      if (toAccId > 0) addDelta(toAccId, dayKey, amount);
    }
  }

  for (const acc of accounts) {
    const dayMap = deltasByAcc.get(acc.id);
    const series = new Array<number>(safeDays);
    let running = round2(acc.currentBalance);
    for (let i = safeDays - 1; i >= 0; i--) {
      series[i] = running;
      const key = dayKeys[i];
      const delta = key ? (dayMap?.get(key) ?? 0) : 0;
      running = round2(running - delta);
    }
    result[acc.id] = series;
  }

  return result;
}

export async function saveFinanceAccount(payload: {
  id?: number;
  orgId: number;
  name: string;
  type: FinanceAccountType;
  accountNumber?: string | null;
  openingBalance?: number;
  isDefault?: boolean;
  note?: string | null;
  status?: "active" | "inactive";
  logo?: File | null;
  removeLogo?: boolean;
}): Promise<FinanceAccountRow> {
  const isDefault = Boolean(payload.isDefault);
  if (isDefault) {
    const existingDefaults = await FinanceAccountModel.find({
      where: { organization: payload.orgId, isDefault: true },
    });
    for (const acc of existingDefaults) {
      const accId = Number((acc as any)?.id ?? 0);
      if (accId && accId !== payload.id) {
        await FinanceAccountModel.update({
          where: { id: accId },
          data: { isDefault: false },
        });
      }
    }
  }

  const data = {
    organization: payload.orgId,
    name: payload.name.trim(),
    type: payload.type,
    accountNumber: payload.accountNumber?.trim() || null,
    isDefault,
    note: payload.note?.trim() || null,
    status: payload.status ?? "active",
    ...(payload.logo
      ? { logo: payload.logo }
      : payload.removeLogo
        ? { logo: null }
        : {}),
  };

  if (payload.id) {
    await FinanceAccountModel.update({ where: { id: payload.id }, data });
    const fresh = await FinanceAccountModel.findById(payload.id);
    return mapAccount(fresh);
  }

  const opening = round2(payload.openingBalance ?? 0);
  const created = await FinanceAccountModel.create({
    data: {
      ...data,
      openingBalance: opening,
      currentBalance: opening,
    },
  });
  const createdId = Number((created as any)?.id ?? (created as any)?.insertId ?? 0);
  const fresh = createdId ? await FinanceAccountModel.findById(createdId) : created;
  return mapAccount(fresh);
}

export async function saveFinanceCategory(payload: {
  id?: number;
  orgId: number;
  name: string;
  type: FinanceCategoryType;
  color?: string | null;
  icon?: string | null;
  status?: "active" | "inactive";
}): Promise<FinanceCategoryRow> {
  const data = {
    organization: payload.orgId,
    name: payload.name.trim(),
    type: payload.type,
    color: payload.color || (payload.type === "income" ? "#10b981" : "#f43f5e"),
    icon: payload.icon || "tag",
    status: payload.status ?? "active",
  };

  if (payload.id) {
    await FinanceCategoryModel.update({ where: { id: payload.id }, data });
    const fresh = await FinanceCategoryModel.findById(payload.id);
    return mapCategory(fresh);
  }

  const created = await FinanceCategoryModel.create({ data });
  const createdId = Number((created as any)?.id ?? (created as any)?.insertId ?? 0);
  const fresh = createdId ? await FinanceCategoryModel.findById(createdId) : created;
  return mapCategory(fresh);
}

export async function createFinanceTransaction(payload: {
  orgId: number;
  branchId: number;
  accountId: number;
  toAccountId?: number | null;
  categoryId?: number | null;
  type: FinanceTransactionType;
  amount: number;
  reference?: string | null;
  note?: string | null;
  occurredAt?: string;
  userId: number;
}): Promise<FinanceTransactionRow> {
  const amount = round2(payload.amount);
  if (amount <= 0) throw new Error("Amount must be greater than zero.");
  if (payload.type === "transfer") {
    if (!payload.toAccountId) throw new Error("Destination account is required.");
    if (payload.toAccountId === payload.accountId) {
      throw new Error("Source and destination accounts must be different.");
    }
  }

  const occurredAt =
    payload.occurredAt?.trim() ||
    new Date().toISOString().slice(0, 19).replace("T", " ");

  const created = await FinanceTransactionModel.create({
    data: {
      organization: payload.orgId,
      branch: payload.branchId,
      account: payload.accountId,
      toAccount: payload.type === "transfer" ? payload.toAccountId! : null,
      category: payload.type === "transfer" ? null : (payload.categoryId ?? null),
      type: payload.type,
      amount,
      reference: payload.reference?.trim() || null,
      note: payload.note?.trim() || null,
      occurredAt: new Date(occurredAt),
      createdBy: payload.userId || null,
    },
  });

  // Update account balances
  const sourceAcc = await FinanceAccountModel.findById(payload.accountId);
  if (sourceAcc) {
    const cur = Number(sourceAcc.currentBalance ?? 0);
    const next = payload.type === "income" ? round2(cur + amount) : round2(cur - amount);
    await FinanceAccountModel.update({
      where: { id: payload.accountId },
      data: { currentBalance: next },
    });
  }

  if (payload.type === "transfer" && payload.toAccountId) {
    const destAcc = await FinanceAccountModel.findById(payload.toAccountId);
    if (destAcc) {
      const cur = Number(destAcc.currentBalance ?? 0);
      await FinanceAccountModel.update({
        where: { id: payload.toAccountId },
        data: { currentBalance: round2(cur + amount) },
      });
    }
  }

  const createdId = Number((created as any)?.id ?? (created as any)?.insertId ?? 0);
  const fresh = createdId ? await FinanceTransactionModel.findById(createdId) : created;
  return mapTransaction(fresh);
}

export async function deleteFinanceTransaction(tx: FinanceTransactionRow): Promise<void> {
  // Reverse balance effects first
  const sourceAcc = await FinanceAccountModel.findById(tx.accountId);
  if (sourceAcc) {
    const cur = Number(sourceAcc.currentBalance ?? 0);
    const next = tx.type === "income" ? round2(cur - tx.amount) : round2(cur + tx.amount);
    await FinanceAccountModel.update({
      where: { id: tx.accountId },
      data: { currentBalance: next },
    });
  }

  if (tx.type === "transfer" && tx.toAccountId) {
    const destAcc = await FinanceAccountModel.findById(tx.toAccountId);
    if (destAcc) {
      const cur = Number(destAcc.currentBalance ?? 0);
      await FinanceAccountModel.update({
        where: { id: tx.toAccountId },
        data: { currentBalance: round2(cur - tx.amount) },
      });
    }
  }

  await FinanceTransactionModel.delete({ where: { id: tx.id } });
}

export type ProfitAndLossSummary = {
  salesRevenue: number;
  salesCount: number;
  cogs: number;
  grossProfit: number;
  otherIncome: number;
  totalExpenses: number;
  netProfit: number;
  netCashflow: number;
};

export async function fetchProfitAndLoss(params: {
  orgId: number;
  branchId?: number | null;
  from: string;
  to: string;
}): Promise<ProfitAndLossSummary> {
  const { orgId, branchId, from, to } = params;
  const txWhere: Record<string, any> = {
    organization: orgId,
    occurredAt: { gte: new Date(`${from}T00:00:00`), lte: new Date(`${to}T23:59:59.999`) },
  };
  if (branchId) txWhere.branch = branchId;

  const txs = await FinanceTransactionModel.find({ where: txWhere });
  let salesRevenue = 0;
  let salesCount = 0;
  let otherIncome = 0;
  let totalExpenses = 0;
  for (const t of txs) {
    const amt = Number(t.amount ?? 0);
    if (t.type === "income") {
      if (t.sourceApp) {
        salesRevenue += amt;
        salesCount += 1;
      } else {
        otherIncome += amt;
      }
    } else if (t.type === "expense") {
      totalExpenses += amt;
    }
  }

  salesRevenue = round2(salesRevenue);
  const cogs = 0;
  otherIncome = round2(otherIncome);
  totalExpenses = round2(totalExpenses);
  const grossProfit = round2(salesRevenue - cogs);
  const netProfit = round2(grossProfit + otherIncome - totalExpenses);
  const netCashflow = round2(salesRevenue + otherIncome - totalExpenses);

  return {
    salesRevenue,
    salesCount,
    cogs,
    grossProfit,
    otherIncome,
    totalExpenses,
    netProfit,
    netCashflow,
  };
}
