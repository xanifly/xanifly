import type { XansqlFileDriver } from "xansql";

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

/**
 * Zero-dependency, zero-Node-builtin Cloudflare R2 storage driver for Xansql
 * (uses Web Crypto API + fetch so it never breaks client/edge bundles).
 * Automatically falls back to null when R2 env vars are not set.
 */
export function createR2FileDriver(): XansqlFileDriver | null {
  const env = getR2Env();
  if (!env) return null;

  return {
    async uploadFile(file: File): Promise<string> {
      const key = makeObjectKey(file);
      const body = new Uint8Array(await file.arrayBuffer());
      const contentType = file.type || "application/octet-stream";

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
        body,
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(
          `R2 upload failed (${res.status}): ${errText.slice(0, 200)}`,
        );
      }

      return env.publicUrl ? `${env.publicUrl}/${key}` : key;
    },

    async deleteFile(id: string): Promise<void> {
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
    },
  };
}
