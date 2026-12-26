import type { XansqlFileDriver } from "xansql";

type ChunkMeta = {
  id: string;
  name?: string;
  type?: string;
  size: number;
  chunkSize?: number;
  totalChunks: number;
};

type R2UnifiedDriver = XansqlFileDriver & {
  upload: (
    chunk: Uint8Array,
    index: number,
    meta: ChunkMeta,
    session?: unknown,
  ) => Promise<void>;
  delete: (id: string, session?: unknown) => Promise<void>;
};

const pendingChunkUploads = new Map<
  string,
  { parts: Uint8Array[]; totalChunks: number; updatedAt: number }
>();

function sweepStaleChunks(now = Date.now()) {
  const MAX_AGE_MS = 10 * 60 * 1000;
  for (const [id, entry] of pendingChunkUploads.entries()) {
    if (now - entry.updatedAt > MAX_AGE_MS) {
      pendingChunkUploads.delete(id);
    }
  }
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, "0");
  }
  return out;
}

async function sha256Hex(data: ArrayBuffer | Uint8Array | string): Promise<string> {
  const bytes =
    typeof data === "string"
      ? new TextEncoder().encode(data)
      : data instanceof Uint8Array
        ? data
        : new Uint8Array(data);
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    bytes as BufferSource,
  );
  return toHex(new Uint8Array(digest));
}

async function hmacBytes(
  key: Uint8Array | string,
  data: string,
): Promise<Uint8Array> {
  const keyBytes =
    typeof key === "string" ? new TextEncoder().encode(key) : key;
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "raw",
    keyBytes as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await globalThis.crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(data),
  );
  return new Uint8Array(sig);
}

function encodeR2Path(key: string): string {
  return key
    .split("/")
    .map((seg) =>
      encodeURIComponent(seg).replace(
        /[!'()*]/g,
        (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
      ),
    )
    .join("/");
}

function getR2Env() {
  if (typeof process === "undefined") return null;
  const accountId = String(process.env.R2_ACCOUNT_ID ?? "").trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID ?? "").trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY ?? "").trim();
  const bucket = String(process.env.R2_BUCKET_NAME ?? "").trim();
  const publicUrl = String(process.env.R2_PUBLIC_URL ?? "")
    .trim()
    .replace(/\/+$/, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

async function signR2Request(params: {
  method: "PUT" | "DELETE" | "GET";
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  key: string;
  body?: Uint8Array;
  contentType?: string;
}): Promise<{ url: string; headers: Record<string, string> }> {
  const host = `${params.accountId}.r2.cloudflarestorage.com`;
  const canonicalUri = `/${encodeR2Path(params.bucket)}/${encodeR2Path(params.key)}`;
  const url = `https://${host}${canonicalUri}`;
  const region = "auto";
  const service = "s3";

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = params.body
    ? await sha256Hex(params.body)
    : await sha256Hex("");

  const headerMap: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (params.contentType) {
    headerMap["content-type"] = params.contentType;
  }

  const sortedKeys = Object.keys(headerMap).sort();
  const canonicalHeaders = sortedKeys
    .map((k) => `${k}:${headerMap[k]}\n`)
    .join("");
  const signedHeaders = sortedKeys.join(";");

  const canonicalRequest = [
    params.method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = await hmacBytes(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = await hmacBytes(kDate, region);
  const kService = await hmacBytes(kRegion, service);
  const kSigning = await hmacBytes(kService, "aws4_request");
  const signature = toHex(await hmacBytes(kSigning, stringToSign));

  const headers: Record<string, string> = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (params.contentType) {
    headers["Content-Type"] = params.contentType;
  }

  return { url, headers };
}

function makeObjectKey(file: File): string {
  const name = String(file.name ?? "");
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot).toLowerCase().slice(0, 10) : "";
  const randBytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(randBytes);
  return `${toHex(randBytes)}${ext}`;
}

function extractKeyFromId(id: string, publicUrl: string): string {
  const trimmed = String(id ?? "").trim();
  if (!trimmed) return "";
  if (publicUrl && trimmed.startsWith(publicUrl + "/")) {
    return trimmed.slice(publicUrl.length + 1);
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).pathname.replace(/^\/+/, "");
    } catch {
      return trimmed;
    }
  }
  return trimmed.replace(/^\/+/, "");
}

function concatChunks(parts: Uint8Array[]): Uint8Array {
  let totalLen = 0;
  for (const p of parts) totalLen += p.byteLength;
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const p of parts) {
    merged.set(p, offset);
    offset += p.byteLength;
  }
  return merged;
}

/**
 * Zero-dependency, zero-Node-builtin Cloudflare R2 storage driver for Xansql.
 * Implements BOTH:
 * - XansqlFileDriver (`uploadFile` / `deleteFile`) for direct server uploads
 * - httpseal/XansqlFileHooks (`upload` / `delete`) for native XansqlBridge chunked uploads
 * Automatically falls back to null when R2 env vars are not set.
 */
export function createR2FileDriver(): R2UnifiedDriver | null {
  const env = getR2Env();
  if (!env) return null;

  const putObject = async (
    key: string,
    body: Uint8Array,
    contentType: string,
  ): Promise<void> => {
    const { url, headers } = await signR2Request({
      method: "PUT",
      accountId: env.accountId,
      accessKeyId: env.accessKeyId,
      secretAccessKey: env.secretAccessKey,
      bucket: env.bucket,
      key,
      body,
      contentType,
    });

    const res = await fetch(url, {
      method: "PUT",
      headers,
      body: body as BodyInit,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(
        `R2 upload failed (${res.status}): ${errText.slice(0, 200)}`,
      );
    }
  };

  const deleteObject = async (id: string): Promise<void> => {
    const key = extractKeyFromId(id, env.publicUrl);
    if (!key) return;
    const { url, headers } = await signR2Request({
      method: "DELETE",
      accountId: env.accountId,
      accessKeyId: env.accessKeyId,
      secretAccessKey: env.secretAccessKey,
      bucket: env.bucket,
      key,
    });
    await fetch(url, {
      method: "DELETE",
      headers,
      signal: AbortSignal.timeout(15_000),
    }).catch(() => {});
  };

  return {
    async uploadFile(file: File): Promise<string> {
      const key = makeObjectKey(file);
      const body = new Uint8Array(await file.arrayBuffer());
      const contentType = file.type || "application/octet-stream";
      await putObject(key, body, contentType);
      return env.publicUrl ? `${env.publicUrl}/${key}` : key;
    },

    async deleteFile(id: string): Promise<void> {
      await deleteObject(id);
    },

    // Native httpseal / @xansql/bridge chunked upload hook
    async upload(chunk: Uint8Array, index: number, meta: ChunkMeta): Promise<void> {
      const key = extractKeyFromId(meta.id, env.publicUrl);
      if (!key) throw new Error("Invalid file upload id.");
      const total = Math.max(1, Number(meta.totalChunks || 1));

      if (total === 1 && index === 0) {
        await putObject(key, chunk, meta.type || "application/octet-stream");
        return;
      }

      const now = Date.now();
      sweepStaleChunks(now);
      const existing = pendingChunkUploads.get(key) ?? {
        parts: new Array<Uint8Array>(total),
        totalChunks: total,
        updatedAt: now,
      };
      existing.parts[index] = chunk;
      existing.updatedAt = now;
      pendingChunkUploads.set(key, existing);

      let received = 0;
      for (let i = 0; i < total; i++) {
        if (existing.parts[i]) received++;
      }
      if (received >= total) {
        pendingChunkUploads.delete(key);
        const merged = concatChunks(existing.parts);
        await putObject(key, merged, meta.type || "application/octet-stream");
      }
    },

    async delete(id: string): Promise<void> {
      await deleteObject(id);
    },
  };
}
