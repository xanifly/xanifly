import XansqlBridge, { type XansqlBridgeAuthorizedFn } from "@xansql/bridge";
import MysqlDialect from "@xansql/mysql";
import type { XansqlCacheAdapter, XansqlConfig } from "xansql";

const BLOCKED_CLIENT_MODELS = new Set(["AuthTokenSchema"]);

const bridgeAuthorized: XansqlBridgeAuthorizedFn = async (ctx, meta) => {
  const sessionCookie = ctx.cookies?.get("xanix_auth");
  if (!sessionCookie) return false;
  if (meta?.model && BLOCKED_CLIENT_MODELS.has(meta.model)) {
    return false;
  }
  if (
    meta?.model === "UserSchema" &&
    (meta.action === "create" || meta.action === "delete")
  ) {
    return false;
  }
  return true;
};

/** Bounded in-memory query cache adapter for server-side `cache: true` reads. */
function createMemoryCache(
  maxEntries = 1000,
  defaultTtlMs = 60_000,
): XansqlCacheAdapter {
  const store = new Map<string, { value: unknown; expiresAt: number }>();

  return {
    ttl: defaultTtlMs,
    get(key) {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt <= Date.now()) {
        store.delete(key);
        return undefined;
      }
      return entry.value;
    },
    set(key, value, ttlMs = defaultTtlMs) {
      if (store.has(key)) store.delete(key);
      while (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey === undefined) break;
        store.delete(oldestKey);
      }
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
    },
    delete(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

const isServer = typeof window === "undefined";
const env = isServer && typeof process !== "undefined" ? process.env : {};
console.log(env.DB_HOST);

const config: XansqlConfig = {
  dialect: XansqlBridge({
    basepath: "/api/xansql",
    engine: "mysql",
    ...(isServer
      ? {
          dialect: MysqlDialect({
            host: env.DB_HOST ?? "187.52.125.35",
            port: env.DB_PORT ? Number(env.DB_PORT) : 3306,
            user: env.DB_USER ?? "root",
            password: env.DB_PASSWORD ?? "root",
            database: env.DB_NAME ?? "xanifly",
            timezone: "Z",
          }),
          authorized: bridgeAuthorized,
        }
      : {}),
  }),
  ...(isServer
    ? {
        file: "./public/uploads",
        cache: createMemoryCache(),
      }
    : {}),
};

export default config;
