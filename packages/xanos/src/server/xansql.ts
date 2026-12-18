import type { Express } from "express";
import type Xansql from "xansql";
import { toRequest, toResponse } from "xanout/http";
import defaultDb from "../db";
import type { XanosXansqlOption } from "./types";

export function normalizeXansqlOption(
  option?: XanosXansqlOption,
): { enabled: boolean; db: Xansql | null; path: string } {
  if (option === false) {
    return { enabled: false, db: null, path: "/api/xansql" };
  }
  if (option && "serve" in option && typeof option.serve === "function") {
    return { enabled: true, db: option, path: "/api/xansql" };
  }
  const obj = (option ?? {}) as {
    db?: Xansql;
    path?: string;
    enabled?: boolean;
  };
  return {
    enabled: obj.enabled ?? true,
    db: obj.db ?? defaultDb,
    path: obj.path ?? "/api/xansql",
  };
}

export function mountXansqlBridge(
  app: Express,
  db: Xansql,
  mountPath: string,
) {
  app.use(mountPath, async (req, res, next) => {
    try {
      const webReq = toRequest(req, { trustProxy: true });
      let webRes = await db.serve(webReq);
      if (!webRes) {
        res.status(404).send("Not Found");
        return;
      }
      if (webRes.status === 204 && req.method !== "HEAD") {
        const headers = new Headers(webRes.headers);
        if (!headers.has("content-type")) {
          headers.set("content-type", "application/json; charset=utf-8");
        }
        webRes = new Response("null", { status: 200, headers });
      }
      await toResponse(res, webRes);
    } catch (err) {
      next(err);
    }
  });
}
