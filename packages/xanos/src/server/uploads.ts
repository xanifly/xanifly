import type { Express } from "express";
import type { XanosUploadsOption } from "./types";

/**
 * Pure R2 redirect handler for legacy `/uploads/:filename` paths.
 * Local disk uploads are completely removed — all files live in Cloudflare R2.
 */
export function mountUploadsHandler(
  app: Express,
  uploads: XanosUploadsOption,
) {
  if (uploads === false || uploads.enabled === false) return;

  const routeBase = (uploads.path ?? "/uploads").replace(/\/+$/, "");

  app.get(`${routeBase}/:filename`, (req, res, next) => {
    try {
      const r2PublicUrl = String(process.env.R2_PUBLIC_URL ?? "")
        .trim()
        .replace(/\/+$/, "");
      if (!r2PublicUrl) {
        next();
        return;
      }

      const raw = decodeURIComponent(req.params.filename ?? "");
      const safeName = raw.split(/[\\/]/).pop() ?? "";
      const prefixMatch = /^[0-9a-f]+_(.+)$/i.exec(safeName);
      const key = prefixMatch?.[1] || safeName;
      if (!key || key === "." || key === "..") {
        next();
        return;
      }

      res.redirect(302, `${r2PublicUrl}/${encodeURIComponent(key)}`);
    } catch {
      next();
    }
  });
}
