import MysqlDialect from "xansql/dialect/Mysql";
import type { XansqlConfig } from "xansql";

const BLOCKED_CLIENT_MODELS = new Set(["AuthTokenSchema"]);

const config: XansqlConfig = {
  ...(typeof window === "undefined"
    ? {
        dialect: MysqlDialect({
          host: process.env.DB_HOST ?? "localhost",
          user: process.env.DB_USER ?? "root",
          password: process.env.DB_PASSWORD ?? "root",
          database: process.env.DB_NAME ?? "xanifly",
          timezone: "Z",
        }),
        file: "./public/uploads",
      }
    : {}),
  cache: {
    ttl: 60_000,
    maxEntries: 500,
  },
  bridge: {
    basepath: "/api/xansql",
    engine: "mysql",
    ...(typeof window === "undefined"
      ? {
          authorized: async (ctx, meta) => {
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
          },
        }
      : {}),
  },
};

export default config;
