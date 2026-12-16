import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

function resolveDbTarget() {
  const env = process.env;
  const dbUrl = env.DATABASE_URL || env.MYSQL_URL;
  let parsed = null;
  if (dbUrl) {
    try {
      const u = new URL(dbUrl);
      parsed = {
        host: u.hostname,
        port: u.port ? Number(u.port) : 3306,
        user: decodeURIComponent(u.username),
        password: decodeURIComponent(u.password),
        database: u.pathname.replace(/^\//, ""),
      };
    } catch {
      console.warn("[startup] Invalid DATABASE_URL / MYSQL_URL format");
    }
  }

  return {
    host: env.DB_HOST || parsed?.host || "localhost",
    port: env.DB_PORT ? Number(env.DB_PORT) : (parsed?.port ?? 3306),
    user: env.DB_USER || parsed?.user || "root",
    password: env.DB_PASSWORD ?? parsed?.password ?? "root",
    database: env.DB_NAME || parsed?.database || "xanifly",
    viaUrl: Boolean(parsed),
  };
}

async function syncSchema() {
  const db = resolveDbTarget();
  console.log("[startup] DB target:", {
    host: db.host,
    port: db.port,
    user: db.user,
    database: db.database,
    viaUrl: db.viaUrl,
  });

  try {
    const mysql = await import("mysql2/promise");
    const conn = await mysql.createConnection({
      host: db.host,
      port: db.port,
      user: db.user,
      password: db.password,
      database: db.database,
      connectTimeout: 5000,
    });
    await conn.ping();
    await conn.end();
    console.log("[startup] MySQL connection OK. Pushing schema...");
  } catch (err) {
    const e = err;
    const subErrors = Array.isArray(e?.errors)
      ? e.errors.map((x) => `${x?.code || ""}:${x?.message || ""}`)
      : [];
    console.error("[startup] MySQL connection failed:", {
      code: e?.code,
      message: e?.message,
      subErrors,
    });
    console.warn("[startup] Skipping xql push main; starting server anyway.");
    return;
  }

  const res = spawnSync("node", ["./node_modules/.bin/xql", "push", "main"], {
    stdio: "inherit",
    env: process.env,
  });
  if (res.status !== 0) {
    console.warn(
      `[startup] xql push main exited with code ${res.status}; starting server anyway.`,
    );
  }
}

async function main() {
  console.log(
    `[startup] Booting xanifly (NODE_ENV=${process.env.NODE_ENV ?? "unset"}, PORT=${process.env.PORT ?? "3000"})...`,
  );

  await syncSchema();

  const entryPath = path.resolve(".xanix/index.js");
  if (!fs.existsSync(entryPath)) {
    console.error(`[startup] Built server entry not found at ${entryPath}`);
    process.exit(1);
  }

  console.log(`[startup] Importing ${entryPath}...`);
  await import(pathToFileURL(entryPath).href);
}

main().catch((err) => {
  console.error("[startup] Fatal error starting server:", err);
  process.exit(1);
});
