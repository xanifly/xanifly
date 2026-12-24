function formatYmd(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/**
 * Returns a compact date/time context string in the organization's timezone
 * (default `Asia/Dhaka`) so the AI computes "today", "yesterday", and "this month"
 * filters accurately without guessing.
 */
export function buildAiDateContextPrompt(timeZone = "Asia/Dhaka"): string {
  const now = new Date();
  const today = formatYmd(now, timeZone);

  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterday = formatYmd(yesterdayDate, timeZone);

  const last7Date = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
  const last7Start = formatYmd(last7Date, timeZone);

  const [yStr = "2026", mStr = "01"] = today.split("-");
  const thisMonthStart = `${yStr}-${mStr}-01`;
  const thisYearStart = `${yStr}-01-01`;

  return [
    `CURRENT DATE & TIME (${timeZone}):`,
    `- Now: ${now.toISOString()}`,
    `- Today: ${today} (range: ${today}T00:00:00+06:00 to ${today}T23:59:59+06:00)`,
    `- Yesterday: ${yesterday} (range: ${yesterday}T00:00:00+06:00 to ${yesterday}T23:59:59+06:00)`,
    `- Last 7 days start: ${last7Start}`,
    `- This month start: ${thisMonthStart}`,
    `- This year start: ${thisYearStart}`,
    `Always use these exact dates when answering "today / আজকে", "yesterday / গতকাল", or "this month / এই মাসে" questions.`,
  ].join("\n");
}

/** Returns start/end Date objects for today or yesterday in Asia/Dhaka (+06:00). */
export function getDhakaDayRange(offsetDays = 0): { start: Date; end: Date; ymd: string } {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  const ymd = formatYmd(target, "Asia/Dhaka");
  return {
    ymd,
    start: new Date(`${ymd}T00:00:00+06:00`),
    end: new Date(`${ymd}T23:59:59.999+06:00`),
  };
}

/** Returns start/end Date objects for the current calendar month in Asia/Dhaka. */
export function getDhakaMonthRange(): { start: Date; end: Date; ym: string } {
  const ymd = formatYmd(new Date(), "Asia/Dhaka");
  const [y = "2026", m = "01"] = ymd.split("-");
  const ym = `${y}-${m}`;
  return {
    ym,
    start: new Date(`${ym}-01T00:00:00+06:00`),
    end: new Date(),
  };
}
