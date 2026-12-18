import fs from "node:fs";
import path from "node:path";
import express from "express";
import { serve } from "xanix/server";
import { toRequest, toResponse } from "xanout/http";
import db from "./xansql/main";
import { Auth } from "./src/auth/session";
import "./src/auth/actions";

const port = Number(process.env.PORT) || 3000;
const app = express();
const uploadsDir = path.resolve(process.cwd(), "public/uploads");

app.set("trust proxy", true);

function resolveUploadFilePath(rawName: string): string | null {
  const safeName = path.basename(decodeURIComponent(rawName));
  if (!safeName || safeName === "." || safeName === "..") return null;

  const direct = path.join(uploadsDir, safeName);
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) {
    return direct;
  }

  // Server uploads (e.g. db.uploadFile) store <uuid>.ext without the bridge anon prefix,
  // while toPublicUploadUrl prefixes browser-style paths with <hex>_.
  const prefixMatch = /^[0-9a-f]+_(.+)$/i.exec(safeName);
  if (prefixMatch?.[1]) {
    const unprefixed = path.join(uploadsDir, prefixMatch[1]);
    if (fs.existsSync(unprefixed) && fs.statSync(unprefixed).isFile()) {
      return unprefixed;
    }
  }

  try {
    const suffix = `_${safeName}`;
    for (const entry of fs.readdirSync(uploadsDir)) {
      if (entry.endsWith(suffix)) {
        const candidate = path.join(uploadsDir, entry);
        if (fs.statSync(candidate).isFile()) return candidate;
      }
    }
  } catch {
    return null;
  }

  return null;
}

app.get("/uploads/:filename", (req, res, next) => {
  try {
    const filePath = resolveUploadFilePath(req.params.filename ?? "");
    if (!filePath) {
      next();
      return;
    }
    res.sendFile(filePath);
  } catch {
    next();
  }
});

app.use("/api/xansql", async (req, res, next) => {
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

app.use(
  serve({
    resolveApp(ctx) {
      if (ctx.pathname.startsWith("/api/webhooks/")) {
        return "public";
      }
      const user = Auth.data();
      if (!user) return "public";
      return user.type === "admin" ? "admin" : "user";
    },
    onNotFound({ pathname: path, renderLayout }) {
      if (!Auth.data() || path === "/signup") {
        return new Response(null, {
          status: 302,
          headers: { Location: "/" },
        });
      }
      return renderLayout();
    },
  }),
);

app.use((_req, res) => {
  res.status(404).send("Not Found");
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Server is running on http://0.0.0.0:${port}`);
});
