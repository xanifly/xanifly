import { createHash } from "node:crypto";
import path from "node:path";
import { serve } from "xanix/server";
import db from "./xansql/main";
import { Auth } from "./src/auth/session";
import { Mail } from "./src/lib/Mail";
import "./src/auth/actions";

const port = Number(process.env.PORT) || 3000;

Bun.serve({
  port,
  fetch: async (req: Request) => {
    const pathname = new URL(req.url).pathname;
    if (pathname.startsWith("/api/uploads/") && req.method === "GET") {
      const rawId = pathname.slice("/api/uploads/".length);
      let safeId = "";
      try {
        safeId = decodeURIComponent(rawId);
      } catch {
        return new Response("Not Found", { status: 404 });
      }
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/.test(safeId) || safeId.includes("..")) {
        return new Response("Not Found", { status: 404 });
      }
      const anonTag = createHash("sha256")
        .update("anonymous")
        .digest("hex")
        .slice(0, 16);
      const uploadsDir = path.resolve(process.cwd(), "uploads");
      const candidates = [
        path.join(uploadsDir, `${anonTag}_${safeId}`),
        path.join(uploadsDir, safeId),
      ];
      for (const filePath of candidates) {
        const file = Bun.file(filePath);
        if (await file.exists()) {
          return new Response(file, {
            status: 200,
            headers: {
              "Content-Type": file.type || "application/octet-stream",
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          });
        }
      }
      return new Response("Not Found", { status: 404 });
    }
    if (pathname === "/api/mail/invite" && req.method === "POST") {
      return await serve(req, {
        resolveApp: () => [],
        notFound: false,
        onNotFound: async () => {
          const user = Auth.data();
          if (!user) {
            return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
          }
          try {
            const payload = (await req.json()) as {
              to?: string;
              organizationName?: string;
              branchName?: string | null;
              inviterName?: string | null;
              acceptUrl?: string;
            };
            const to = (payload?.to ?? "").trim().toLowerCase();
            const organizationName = (payload?.organizationName ?? "").trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !organizationName) {
              return Response.json(
                { ok: false, error: "Invalid invitation email payload" },
                { status: 400 },
              );
            }
            const res = await Mail.sendOrganizationInvitation({
              to,
              organizationName,
              branchName: payload?.branchName ?? null,
              inviterName: payload?.inviterName ?? user.name ?? user.email ?? "Owner",
              acceptUrl: payload?.acceptUrl ?? "https://xanifly.com",
            });
            return Response.json({ ok: true, delivered: res.delivered });
          } catch (err) {
            return Response.json(
              {
                ok: false,
                error: err instanceof Error ? err.message : "Failed to send email",
              },
              { status: 500 },
            );
          }
        },
      }) ?? Response.json({ ok: false, error: "Not Found" }, { status: 404 });
    }
    if (pathname.startsWith("/api/xansql")) {
      const res = await db.serve(req);
      if (!res) return new Response("Not Found", { status: 404 });
      if (res.status === 204 && req.method !== "HEAD") {
        const headers = new Headers(res.headers);
        if (!headers.has("content-type")) {
          headers.set("content-type", "application/json; charset=utf-8");
        }
        return new Response("null", { status: 200, headers });
      }
      return res;
    }
    return (
      (await serve(req, {
        resolveApp() {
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
      })) ?? new Response("Not Found", { status: 404 })
    );
  },
});

console.log(`Server is running on http://localhost:${port}`);
