import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { ProductModel, ProductVariantModel } from "../db";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

function resolveGeminiApiKey(): string {
  return String(
    process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "",
  ).trim();
}

function guessMimeFromPath(p: string): string {
  const lower = p.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

async function readImageInlineData(
  src: string,
): Promise<{ mimeType: string; data: string } | null> {
  const clean = String(src ?? "").trim();
  if (!clean) return null;

  try {
    // 1. Remote HTTP/HTTPS URL
    if (/^https?:\/\//i.test(clean)) {
      const res = await fetch(clean, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) return null;
      const ct = String(res.headers.get("content-type") ?? "")
        .split(";")[0]
        ?.trim();
      const mimeType =
        ct && ct !== "application/octet-stream" ? ct : guessMimeFromPath(clean);
      return { mimeType, data: buf.toString("base64") };
    }

    // 2. Legacy "/uploads/..." path -> fetch directly from Cloudflare R2
    const rel = clean.replace(/^\/+/, "");
    const baseName = rel.replace(/^uploads\//, "").replace(/^2f183a4e64493af3_/, "");
    const r2PublicUrl = String(process.env.R2_PUBLIC_URL ?? "")
      .trim()
      .replace(/\/+$/, "");
    if (r2PublicUrl && baseName) {
      const r2Url = `${r2PublicUrl}/${encodeURIComponent(baseName)}`;
      const res = await fetch(r2Url, { signal: AbortSignal.timeout(12_000) });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) return null;
      const ct = String(res.headers.get("content-type") ?? "")
        .split(";")[0]
        ?.trim();
      const mimeType =
        ct && ct !== "application/octet-stream" ? ct : guessMimeFromPath(baseName);
      return { mimeType, data: buf.toString("base64") };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Generates and caches a concise visual description for a product thumbnail.
 * Stored on `products.imageDescription` so future photo matches are fast and cheap.
 */
export async function generateProductImageDescription(
  imageSrc: string,
): Promise<string | null> {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey || !imageSrc) return null;

  const img = await readImageInlineData(imageSrc);
  if (!img) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const resp = await ai.models.generateContent({
      model: String(process.env.AI_MODEL ?? "").trim() || DEFAULT_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: "Describe this image concisely in 15-30 English keywords focusing on the main subject, objects, colors, material, shape, style, and any visible text. Output ONLY the keywords/description.",
            },
            { inlineData: img },
          ],
        },
      ],
    });
    const candParts: any[] =
      (resp as any)?.candidates?.[0]?.content?.parts ?? [];
    const text = candParts
      .filter((p) => typeof p?.text === "string" && p.text)
      .map((p) => String(p.text))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 480);
    return text || null;
  } catch {
    return null;
  }
}

function tokenize(text: string): string[] {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

/**
 * Hybrid Visual Product Match:
 *  1) Lazily populates missing `imageDescription` for products that have thumbnails.
 *  2) Ranks candidates by keyword overlap against `imageDescription` + `name` + `shortDescription` + `tags`.
 *  3) Visually verifies the top candidates directly against the customer's photo with Gemini.
 */
export async function matchProductByVisual(params: {
  orgId: number;
  query: string;
  customerImageUrl?: string;
}): Promise<{
  matched: boolean;
  product?: {
    id: number;
    name: string;
    type: string;
    description?: string;
    imageUrl?: string;
    price: number | null;
    hasVariants: boolean;
    variants: Array<{ id: number; title: string; price: number }>;
  };
}> {
  const apiKey = resolveGeminiApiKey();
  if (!params.orgId || !apiKey) return { matched: false };

  const allRows = await ProductModel.find({
    where: {
      organization: params.orgId,
      status: "active",
      thumbnail: { not: null },
    },
    select: {
      id: true,
      name: true,
      productType: true,
      shortDescription: true,
      thumbnail: true,
      imageDescription: true,
      tags: true,
      hasVariants: true,
    },
    order: { id: "desc" },
    limit: { take: 60, skip: 0 },
  });

  const products = (Array.isArray(allRows) ? allRows : []).filter((p: any) =>
    Boolean(p?.thumbnail),
  );
  if (products.length === 0) return { matched: false };

  // Step 1: Lazily backfill missing imageDescription (cap at 12 per call so it stays fast)
  const missingDesc = products.filter((p: any) => !p.imageDescription).slice(0, 12);
  if (missingDesc.length > 0) {
    await Promise.all(
      missingDesc.map(async (p: any) => {
        const desc = await generateProductImageDescription(String(p.thumbnail));
        if (desc) {
          p.imageDescription = desc;
          await ProductModel.update({
            where: { id: p.id },
            data: { imageDescription: desc },
          }).catch(() => {});
        }
      }),
    );
  }

  // Step 2: Score candidates by keyword overlap against stored imageDescription + metadata
  const queryTokens = tokenize(params.query);
  const scored = products
    .map((p: any) => {
      const hay = [
        p.name,
        p.imageDescription,
        p.shortDescription,
        Array.isArray(p.tags) ? p.tags.join(" ") : "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      let score = 0;
      for (const tok of queryTokens) {
        if (hay.includes(tok)) score += 1;
      }
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score);

  const candidates = scored
    .filter((s, idx) => s.score > 0 || idx < 6)
    .slice(0, 6)
    .map((s) => s.product);

  if (candidates.length === 0) return { matched: false };

  // Step 3: Visual verification if customerImageUrl is available
  let chosen: any = null;
  if (params.customerImageUrl) {
    const custImg = await readImageInlineData(params.customerImageUrl);
    if (custImg) {
      const parts: any[] = [
        {
          text: "The FIRST image is sent by a customer. The following numbered images are product thumbnails from our catalog. Reply with ONLY the matching product ID (exact number) if one of the catalog images shows the same photo or exact same product. If none match, reply with ONLY: NONE.",
        },
        { inlineData: custImg },
      ];
      let attachedCount = 0;
      for (const c of candidates) {
        const thumb = await readImageInlineData(String(c.thumbnail));
        if (!thumb) continue;
        parts.push({ text: `Product ID ${c.id}: ${c.name}` });
        parts.push({ inlineData: thumb });
        attachedCount += 1;
      }
      if (attachedCount > 0) {
        try {
          const ai = new GoogleGenAI({ apiKey });
          const resp = await ai.models.generateContent({
            model: String(process.env.AI_MODEL ?? "").trim() || DEFAULT_MODEL,
            contents: [{ role: "user", parts }],
          });
          const candParts: any[] =
            (resp as any)?.candidates?.[0]?.content?.parts ?? [];
          const rawAns = candParts
            .filter((p) => typeof p?.text === "string" && p.text)
            .map((p) => String(p.text))
            .join("")
            .trim();
          if (!/^NONE$/i.test(rawAns)) {
            const idMatch = rawAns.match(/\d+/);
            if (idMatch) {
              const matchedId = Number(idMatch[0]);
              chosen = candidates.find((c: any) => Number(c.id) === matchedId) ?? null;
            }
          }
          console.info(
            `[visual-match] query="${params.query}" candidates=${attachedCount} raw="${rawAns}" matched=${chosen?.id ?? "none"}`,
          );
        } catch {
          chosen = null;
        }
      }
    }
  }

  // Fallback: if no customerImageUrl provided, use high-confidence keyword match only (score >= 2)
  if (!chosen && !params.customerImageUrl && scored[0] && scored[0].score >= 2) {
    chosen = scored[0].product;
  }

  if (!chosen) return { matched: false };

  const vRows = await ProductVariantModel.find({
    where: { organization: params.orgId, product: chosen.id, status: "active" },
    select: { id: true, title: true, sellingPrice: true },
    order: { isDefault: "desc", id: "asc" },
    limit: { take: 10, skip: 0 },
  });
  const variants = Array.isArray(vRows) ? vRows : [];

  return {
    matched: true,
    product: {
      id: chosen.id,
      name: chosen.name,
      type: chosen.productType,
      description: chosen.shortDescription || undefined,
      imageUrl: chosen.thumbnail || undefined,
      price: variants[0] ? Number(variants[0].sellingPrice ?? 0) : null,
      hasVariants: Boolean(chosen.hasVariants) && variants.length > 1,
      variants: variants.map((v: any) => ({
        id: v.id,
        title: v.title,
        price: Number(v.sellingPrice ?? 0),
      })),
    },
  };
}
