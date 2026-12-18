export type UsageRateRule = {
  unitSize: number;
  unitPrice: number;
};

export type WalletRates = {
  dbRead: UsageRateRule;
  dbWrite: UsageRateRule;
  aiInputToken: UsageRateRule;
  aiOutputToken: UsageRateRule;
  aiVoiceSecond: UsageRateRule;
};

export type UsageCounts = {
  dbReads?: number;
  dbWrites?: number;
  aiInputTokens?: number;
  aiOutputTokens?: number;
  aiVoiceSeconds?: number;
};

export const DEFAULT_USAGE_RATES: WalletRates = {
  dbRead: { unitSize: 10_000, unitPrice: 0.01 },
  dbWrite: { unitSize: 10_000, unitPrice: 0.05 },
  aiInputToken: { unitSize: 1_000_000, unitPrice: 0.5 },
  aiOutputToken: { unitSize: 1_000_000, unitPrice: 1.5 },
  aiVoiceSecond: { unitSize: 60, unitPrice: 0.05 },
};

export function resolveWalletRates(
  customRates?: Partial<WalletRates> | null,
): WalletRates {
  if (!customRates) return DEFAULT_USAGE_RATES;
  return {
    dbRead: customRates.dbRead ?? DEFAULT_USAGE_RATES.dbRead,
    dbWrite: customRates.dbWrite ?? DEFAULT_USAGE_RATES.dbWrite,
    aiInputToken: customRates.aiInputToken ?? DEFAULT_USAGE_RATES.aiInputToken,
    aiOutputToken: customRates.aiOutputToken ?? DEFAULT_USAGE_RATES.aiOutputToken,
    aiVoiceSecond: customRates.aiVoiceSecond ?? DEFAULT_USAGE_RATES.aiVoiceSecond,
  };
}

export function calculateUsageCost(
  counts: UsageCounts,
  customRates?: Partial<WalletRates> | null,
): number {
  const rates = resolveWalletRates(customRates);
  const total =
    ((counts.dbReads ?? 0) / rates.dbRead.unitSize) * rates.dbRead.unitPrice +
    ((counts.dbWrites ?? 0) / rates.dbWrite.unitSize) * rates.dbWrite.unitPrice +
    ((counts.aiInputTokens ?? 0) / rates.aiInputToken.unitSize) *
      rates.aiInputToken.unitPrice +
    ((counts.aiOutputTokens ?? 0) / rates.aiOutputToken.unitSize) *
      rates.aiOutputToken.unitPrice +
    ((counts.aiVoiceSeconds ?? 0) / rates.aiVoiceSecond.unitSize) *
      rates.aiVoiceSecond.unitPrice;

  return Number(total.toFixed(6));
}
