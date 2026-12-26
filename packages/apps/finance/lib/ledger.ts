import { FinanceAccountModel, FinanceTransactionModel } from "../db";

export type FinanceLedgerEntryInput = {
  orgId: number;
  branchId: number;
  amount: number;
  accountId?: number | null;
  sourceApp?: string | null;
  sourceId?: number | null;
  sourceRef?: string | null;
  paymentMethod?: string | null;
  categoryId?: number | null;
  note?: string | null;
  occurredAt?: Date;
  userId?: number | null;
};

export type FinanceLedgerResult = {
  ok: boolean;
  transactionId?: number;
  accountId?: number;
  duplicate?: boolean;
  error?: string;
};

export type FinanceAccountFlowTotals = {
  totalIn: number;
  totalOut: number;
  transferIn: number;
  transferOut: number;
};

export type FinanceAccountOption = {
  id: number;
  name: string;
  type: "cash" | "bank" | "mfs";
  logo: string | null;
  isDefault: boolean;
};

function relationId(raw: unknown): number {
  if (raw && typeof raw === "object" && "id" in raw) {
    return Number((raw as any).id ?? 0);
  }
  return Number(raw ?? 0);
}

/**
 * Resolves the target FinanceAccount (payment method) for a transaction:
 * 1. Explicit `accountId` if valid and active in this org.
 * 2. Matching account name/type for `paymentMethod` (e.g. "bkash", "nagad", "bank", "cash").
 * 3. Org default account (`isDefault: true`).
 * 4. First active account in the org.
 */
async function resolveAccountForEntry(
  orgId: number,
  explicitAccountId?: number | null,
  paymentMethod?: string | null,
): Promise<any | null> {
  const accounts = (await FinanceAccountModel.find({
    where: { organization: orgId, status: "active" },
    order: { isDefault: "desc", id: "asc" },
    limit: { take: 50, skip: 0 },
  }).catch(() => [])) as any[];

  if (!accounts || accounts.length === 0) return null;

  if (explicitAccountId && explicitAccountId > 0) {
    const exact = accounts.find((a) => Number(a.id) === Number(explicitAccountId));
    if (exact) return exact;
  }

  const pm = String(paymentMethod ?? "").trim().toLowerCase();
  if (pm) {
    const byName = accounts.find((a) =>
      String(a.name ?? "").toLowerCase().includes(pm),
    );
    if (byName) return byName;

    if (pm === "cod" || pm === "cash") {
      const cash = accounts.find((a) => a.type === "cash");
      if (cash) return cash;
    } else if (pm === "bank" || pm === "card" || pm === "transfer") {
      const bank = accounts.find((a) => a.type === "bank");
      if (bank) return bank;
    } else if (pm === "bkash" || pm === "nagad" || pm === "rocket" || pm === "mfs") {
      const mfs = accounts.find((a) => a.type === "mfs");
      if (mfs) return mfs;
    }
  }

  return accounts.find((a) => Boolean(a.isDefault)) ?? accounts[0] ?? null;
}

async function recordEntry(
  type: "income" | "expense",
  input: FinanceLedgerEntryInput,
): Promise<FinanceLedgerResult> {
  const orgId = Number(input.orgId ?? 0);
  const branchId = Number(input.branchId ?? 0);
  const amount = Number(Number(input.amount ?? 0).toFixed(2));
  if (!orgId || !branchId || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Invalid orgId, branchId, or amount." };
  }

  const sourceApp = input.sourceApp ? String(input.sourceApp).trim() : null;
  const sourceId =
    input.sourceId && Number(input.sourceId) > 0 ? Number(input.sourceId) : null;

  const account = await resolveAccountForEntry(
    orgId,
    input.accountId,
    input.paymentMethod,
  );
  if (!account?.id) {
    return {
      ok: false,
      error: "No active Finance account found. Create an account first.",
    };
  }

  const accountId = Number(account.id);
  const createdRaw: any = await FinanceTransactionModel.create({
    data: {
      organization: orgId,
      branch: branchId,
      account: accountId,
      toAccount: null,
      category:
        input.categoryId && input.categoryId > 0 ? input.categoryId : null,
      type,
      sourceApp,
      sourceId,
      sourceRef: input.sourceRef ? String(input.sourceRef).trim().slice(0, 100) : null,
      paymentMethod: input.paymentMethod
        ? String(input.paymentMethod).trim().slice(0, 40)
        : null,
      amount,
      reference: input.sourceRef ? String(input.sourceRef).trim().slice(0, 100) : null,
      note: input.note ? String(input.note).trim().slice(0, 500) : null,
      occurredAt: input.occurredAt ?? new Date(),
      createdBy: input.userId && input.userId > 0 ? Number(input.userId) : null,
    },
  });
  const created = Array.isArray(createdRaw) ? createdRaw[0] : createdRaw;

  const prevBal = Number(account.currentBalance ?? 0);
  const nextBal =
    type === "income"
      ? Number((prevBal + amount).toFixed(2))
      : Number((prevBal - amount).toFixed(2));
  await FinanceAccountModel.update({
    where: { id: accountId },
    data: { currentBalance: nextBal },
  });

  return {
    ok: true,
    transactionId: Number(created?.id ?? 0),
    accountId,
  };
}

/**
 * Central reusable Finance ledger API for all Xanifly apps
 * (Orders, POS, Invoices, Purchases, HRM, Services, etc.).
 */
export const Finance = {
  /** Lists active Finance accounts (payment methods) for dropdown selectors in other apps. */
  async listActiveAccounts(orgId: number): Promise<FinanceAccountOption[]> {
    if (!orgId) return [];
    const rows = (await FinanceAccountModel.find({
      where: { organization: orgId, status: "active" },
      order: { isDefault: "desc", id: "asc" },
      limit: { take: 50, skip: 0 },
    }).catch(() => [])) as any[];
    return (rows ?? []).map((a) => ({
      id: Number(a.id),
      name: String(a.name ?? ""),
      type: (a.type === "bank" || a.type === "mfs" ? a.type : "cash") as
        | "cash"
        | "bank"
        | "mfs",
      logo: typeof a.logo === "string" && a.logo.trim() ? a.logo.trim() : null,
      isDefault: Boolean(a.isDefault),
    }));
  },

  /** Record money coming IN (income) into a Finance account (payment method). */
  recordIn(input: FinanceLedgerEntryInput): Promise<FinanceLedgerResult> {
    return recordEntry("income", input);
  },

  /** Record money going OUT (expense) from a Finance account (payment method). */
  recordOut(input: FinanceLedgerEntryInput): Promise<FinanceLedgerResult> {
    return recordEntry("expense", input);
  },

  /**
   * Returns net money currently recorded in Finance for a given source record
   * (`SUM(income) - SUM(expense)`), used as the single source of truth.
   */
  async getPaidTotal(params: {
    orgId: number;
    sourceApp: string;
    sourceId: number;
  }): Promise<number> {
    const orgId = Number(params.orgId ?? 0);
    const sourceApp = String(params.sourceApp ?? "").trim();
    const sourceId = Number(params.sourceId ?? 0);
    if (!orgId || !sourceApp || !sourceId) return 0;

    const rows = (await FinanceTransactionModel.find({
      where: {
        organization: orgId,
        sourceApp,
        sourceId,
      },
      select: { type: true, amount: true },
      limit: { take: 200, skip: 0 },
    }).catch(() => [])) as any[];

    let total = 0;
    for (const row of rows ?? []) {
      const amt = Number(row.amount ?? 0);
      if (row.type === "income") total += amt;
      else if (row.type === "expense") total -= amt;
    }
    return Number(total.toFixed(2));
  },

  /**
   * Syncs a source record's target paid amount against Finance:
   * - If target > already recorded → records the positive delta as income.
   * - If target < already recorded → records the negative delta as expense/reversal.
   * - If equal → no-op.
   */
  async syncPaid(params: {
    orgId: number;
    branchId: number;
    sourceApp: string;
    sourceId: number;
    sourceRef?: string | null;
    targetAmount: number;
    accountId?: number | null;
    paymentMethod?: string | null;
    note?: string | null;
    userId?: number | null;
  }): Promise<FinanceLedgerResult> {
    const target = Number(Math.max(0, Number(params.targetAmount ?? 0)).toFixed(2));
    const already = await this.getPaidTotal({
      orgId: params.orgId,
      sourceApp: params.sourceApp,
      sourceId: params.sourceId,
    });
    const diff = Number((target - already).toFixed(2));
    if (Math.abs(diff) < 0.01) {
      return { ok: true, duplicate: true };
    }

    if (diff > 0) {
      return recordEntry("income", {
        orgId: params.orgId,
        branchId: params.branchId,
        accountId: params.accountId ?? null,
        amount: diff,
        sourceApp: params.sourceApp,
        sourceId: params.sourceId,
        sourceRef: params.sourceRef ?? null,
        paymentMethod: params.paymentMethod ?? null,
        note: params.note ?? null,
        userId: params.userId ?? null,
      });
    }

    return recordEntry("expense", {
      orgId: params.orgId,
      branchId: params.branchId,
      accountId: params.accountId ?? null,
      amount: Math.abs(diff),
      sourceApp: params.sourceApp,
      sourceId: params.sourceId,
      sourceRef: params.sourceRef ?? null,
      paymentMethod: params.paymentMethod ?? null,
      note: params.note ?? `Adjustment / refund for ${params.sourceRef || `${params.sourceApp}#${params.sourceId}`}`,
      userId: params.userId ?? null,
    });
  },

  /** Audit-safe reversal: creates offsetting expense entries for all income rows of a source record. */
  async reverse(params: {
    orgId: number;
    branchId: number;
    sourceApp: string;
    sourceId: number;
    sourceRef?: string | null;
    reason?: string | null;
    userId?: number | null;
  }): Promise<FinanceLedgerResult> {
    const originals = (await FinanceTransactionModel.find({
      where: {
        organization: params.orgId,
        sourceApp: params.sourceApp,
        sourceId: params.sourceId,
        type: "income",
      },
      limit: { take: 100, skip: 0 },
    }).catch(() => [])) as any[];

    if (!originals || originals.length === 0) {
      return { ok: true, duplicate: false };
    }

    let lastResult: FinanceLedgerResult = { ok: true };
    for (const original of originals) {
      lastResult = await recordEntry("expense", {
        orgId: params.orgId,
        branchId: params.branchId,
        accountId: relationId(original.account),
        amount: Number(original.amount ?? 0),
        sourceApp: params.sourceApp,
        sourceId: params.sourceId,
        sourceRef: params.sourceRef ?? original.sourceRef ?? null,
        paymentMethod: original.paymentMethod ?? null,
        note: params.reason
          ? `Reversal: ${params.reason}`
          : `Reversal of ${original.sourceRef || `${params.sourceApp}#${params.sourceId}`}`,
        userId: params.userId ?? null,
      });
    }
    return lastResult;
  },

  /** Aggregate live In / Out / Transfer totals per Finance account for bank-card stats. */
  async getAccountTotals(
    orgId: number,
  ): Promise<Record<number, FinanceAccountFlowTotals>> {
    const result: Record<number, FinanceAccountFlowTotals> = {};
    if (!orgId) return result;
    const ensure = (id: number) => {
      if (!result[id]) {
        result[id] = { totalIn: 0, totalOut: 0, transferIn: 0, transferOut: 0 };
      }
      return result[id]!;
    };

    const rows = (await FinanceTransactionModel.find({
      where: { organization: orgId },
      select: { account: true, toAccount: true, type: true, amount: true },
      limit: { take: 5000, skip: 0 },
    }).catch(() => [])) as any[];

    for (const tx of rows ?? []) {
      const amt = Number(tx.amount ?? 0);
      const fromId = relationId(tx.account);
      const toId = relationId(tx.toAccount);
      if (tx.type === "income" && fromId > 0) {
        ensure(fromId).totalIn += amt;
      } else if (tx.type === "expense" && fromId > 0) {
        ensure(fromId).totalOut += amt;
      } else if (tx.type === "transfer") {
        if (fromId > 0) ensure(fromId).transferOut += amt;
        if (toId > 0) ensure(toId).transferIn += amt;
      }
    }
    return result;
  },
};
