import XansqlBridge, { type XansqlBridgeAuthorizedFn } from "@xansql/bridge";
import MemoryCacheAdapter from "@xansql/cache-memory";
import MysqlDialect from "@xansql/mysql";
import type { XansqlConfig, XansqlHooks } from "xansql";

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

/**
 * Workaround for xansql UpdateExecutor only tracking `val instanceof File`:
 * cleans up disk files when a file column is cleared (`null`) or replaced via bridge string ref.
 */
function createFileCleanupHooks(): XansqlHooks {
  const pendingDeletes = new WeakMap<object, string[]>();

  return {
    async beforeUpdate(args, ctx) {
      if (!ctx.db.hasFileStorage || !args?.data || !args?.where) return;
      const model = ctx.db.models.get(ctx.table);
      if (!model) return;

      const targetCols = Object.entries(args.data)
        .filter(([col, val]) => {
          const field = (model.schema as Record<string, { meta?: { kind?: string } }>)[col];
          return (
            field?.meta?.kind === "file" &&
            (val === null || typeof val === "string")
          );
        })
        .map(([col]) => col);

      if (targetCols.length === 0) return;

      const select: Record<string, true> = {};
      for (const col of targetCols) select[col] = true;

      const existingRows = await model.find({
        select,
        where: args.where,
        primary: true,
        transform: false,
        cache: false,
      });

      const staleRefs: string[] = [];
      for (const row of existingRows) {
        for (const col of targetCols) {
          const prevRef = row[col];
          const nextVal = args.data[col];
          if (typeof prevRef === "string" && prevRef && prevRef !== nextVal) {
            staleRefs.push(prevRef);
          }
        }
      }

      if (staleRefs.length > 0) {
        pendingDeletes.set(args, staleRefs);
      }
    },
    async afterUpdate(_results, args, ctx) {
      const staleRefs = pendingDeletes.get(args);
      if (!staleRefs?.length) return;
      pendingDeletes.delete(args);

      await Promise.all(
        staleRefs.map((ref) => ctx.db.deleteFile(ref).catch(() => {})),
      );
    },
  };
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
        file: "./public/uploads",
        cache: MemoryCacheAdapter({ maxEntries: 1000, ttl: 60_000 }),
        hooks: createFileCleanupHooks(),
      }
    : {}),
};

export default config;
