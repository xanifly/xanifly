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

const dbUrl = env.DATABASE_URL || env.MYSQL_URL;
const parsedDbUrl = dbUrl
  ? (() => {
      try {
        const u = new URL(dbUrl);
        return {
          host: u.hostname,
          port: u.port ? Number(u.port) : 3306,
          user: decodeURIComponent(u.username),
          password: decodeURIComponent(u.password),
          database: u.pathname.replace(/^\//, ""),
        };
      } catch {
        return null;
      }
    })()
  : null;

const config: XansqlConfig = {
  dialect: XansqlBridge({
    basepath: "/api/xansql",
    engine: "mysql",
    ...(isServer
      ? {
          dialect: MysqlDialect({
            host: env.DB_HOST || parsedDbUrl?.host || "localhost",
            port: env.DB_PORT
              ? Number(env.DB_PORT)
              : (parsedDbUrl?.port ?? 3306),
            user: env.DB_USER || parsedDbUrl?.user || "root",
            password: env.DB_PASSWORD ?? parsedDbUrl?.password ?? "root",
            database: env.DB_NAME || parsedDbUrl?.database || "xanifly",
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
