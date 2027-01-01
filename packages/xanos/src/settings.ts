import { SettingModel } from "./db";

function unwrapSettingValue<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return trimmed as unknown as T;
    }
  }
  if (
    parsed &&
    typeof parsed === "object" &&
    !Array.isArray(parsed) &&
    "v" in (parsed as Record<string, unknown>) &&
    Object.keys(parsed as Record<string, unknown>).length === 1
  ) {
    const inner = (parsed as Record<string, unknown>).v;
    return (inner === undefined ? fallback : inner) as T;
  }
  return parsed as T;
}

function wrapSettingValue<T>(value: T): Record<string, unknown> {
  return { v: value === undefined ? null : value };
}

function buildScopeWhere(
  orgId: number | null | undefined,
  namespace: string,
  key?: string,
): Record<string, unknown> {
  const where: Record<string, unknown> = {
    organization: orgId && orgId > 0 ? orgId : null,
    namespace,
  };
  if (key !== undefined) where.key = key;
  return where;
}

/**
 * Read a single typed setting value from the universal `settings` table.
 * Pass `orgId = null` for platform/global settings.
 */
export async function getSetting<T>(
  orgId: number | null | undefined,
  namespace: string,
  key: string,
  fallback: T,
): Promise<T> {
  try {
    const row = (await SettingModel.findOne({
      where: buildScopeWhere(orgId, namespace, key) as any,
      select: { value: true },
    })) as { value?: unknown } | null;
    if (!row) return fallback;
    return unwrapSettingValue<T>(row.value, fallback);
  } catch {
    return fallback;
  }
}

/**
 * Create or update a single setting value in the universal `settings` table.
 */
export async function setSetting<T>(
  orgId: number | null | undefined,
  namespace: string,
  key: string,
  value: T,
): Promise<T> {
  const existing = (await SettingModel.findOne({
    where: buildScopeWhere(orgId, namespace, key) as any,
    select: { id: true },
  })) as { id?: number } | null;

  if (existing?.id) {
    await SettingModel.update({
      where: { id: existing.id },
      data: { value: wrapSettingValue(value) },
    });
  } else {
    await SettingModel.create({
      data: {
        organization: orgId && orgId > 0 ? orgId : null,
        namespace,
        key,
        value: wrapSettingValue(value),
      },
    });
  }

  return value;
}

/**
 * Load all keys for a namespace merged onto typed defaults.
 */
export async function getNamespaceSettings<T extends Record<string, any>>(
  orgId: number | null | undefined,
  namespace: string,
  defaults: T,
): Promise<T> {
  const result = { ...defaults };
  try {
    const rows = (await SettingModel.find({
      where: buildScopeWhere(orgId, namespace) as any,
      select: { key: true, value: true },
    })) as Array<{ key?: string; value?: unknown }>;

    for (const row of rows ?? []) {
      const k = row.key;
      if (!k || !(k in defaults)) continue;
      (result as Record<string, unknown>)[k] = unwrapSettingValue(
        row.value,
        defaults[k],
      );
    }
  } catch {
    return result;
  }
  return result;
}

/**
 * Persist multiple keys under a namespace in the universal `settings` table.
 */
export async function setNamespaceSettings<T extends Record<string, any>>(
  orgId: number | null | undefined,
  namespace: string,
  values: Partial<T>,
): Promise<void> {
  const entries = Object.entries(values).filter(([, v]) => v !== undefined);
  await Promise.all(
    entries.map(([key, value]) => setSetting(orgId, namespace, key, value)),
  );
}

/**
 * Delete a single key from the universal `settings` table.
 */
export async function deleteSetting(
  orgId: number | null | undefined,
  namespace: string,
  key: string,
): Promise<void> {
  await SettingModel.delete({
    where: buildScopeWhere(orgId, namespace, key) as any,
  });
}

export const Settings = {
  get: getSetting,
  set: setSetting,
  getNamespace: getNamespaceSettings,
  setNamespace: setNamespaceSettings,
  delete: deleteSetting,
};
