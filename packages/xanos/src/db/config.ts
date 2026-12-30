import XansqlBridge, { type XansqlBridgeAuthorizedFn } from "@xansql/bridge";
import MemoryCacheAdapter from "@xansql/cache-memory";
import MysqlDialect from "@xansql/mysql";
import type { XansqlConfig } from "xansql";
import { createR2FileDriver } from "./r2Storage";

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

const isServer = typeof window === "undefined";
if (
  isServer &&
  typeof process !== "undefined" &&
  typeof process.loadEnvFile === "function"
) {
  try {
    process.loadEnvFile();
  } catch {}
}

const config: XansqlConfig = {
  dialect: XansqlBridge({
    basepath: "/api/xansql",
    engine: "mysql",
    ...(isServer
      ? {
          dialect: MysqlDialect({
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME,
            allowPublicKeyRetrieval: true,
            timezone: "Z",
            waitForConnections: true,
            connectionLimit: 25,
            maxIdle: 10,
            idleTimeout: 30_000,
            enableKeepAlive: true,
            keepAliveInitialDelay: 10_000,
            connectTimeout: 10_000,
          }),
          authorized: bridgeAuthorized,
        }
      : {}),
  }),
  ...(isServer
    ? {
        file: createR2FileDriver() ?? undefined,
        cache: MemoryCacheAdapter({ maxEntries: 1000, ttl: 60_000 }),
      }
    : {}),
};

export default config;
