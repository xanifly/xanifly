import fs from "node:fs";
import path from "node:path";
import type { Express } from "express";
import type { XanosUploadsOption } from "./types";

function resolveUploadFilePath(
  uploadsDir: string,
  rawName: string,
): string | null {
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

export function mountUploadsHandler(
  app: Express,
  uploads: XanosUploadsOption,
) {
  if (uploads === false || uploads.enabled === false) return;

  const uploadsDir = path.resolve(
    process.cwd(),
    uploads.dir ?? "public/uploads",
  );
  const routeBase = (uploads.path ?? "/uploads").replace(/\/+$/, "");

  app.get(`${routeBase}/:filename`, (req, res, next) => {
    try {
      const filePath = resolveUploadFilePath(
        uploadsDir,
        req.params.filename ?? "",
      );
      if (!filePath) {
        const r2PublicUrl = String(process.env.R2_PUBLIC_URL ?? "")
          .trim()
          .replace(/\/+$/, "");
        if (r2PublicUrl) {
          const safeName = path.basename(
            decodeURIComponent(req.params.filename ?? ""),
          );
          const prefixMatch = /^[0-9a-f]+_(.+)$/i.exec(safeName);
          const key = prefixMatch?.[1] || safeName;
          if (key && key !== "." && key !== "..") {
            res.redirect(302, `${r2PublicUrl}/${encodeURIComponent(key)}`);
            return;
          }
        }
        next();
        return;
      }
      res.sendFile(filePath);
    } catch {
      next();
    }
  });
}
