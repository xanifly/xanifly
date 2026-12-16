import { serve } from "xanix/server";
import db from "./xansql/main";
import { Auth } from "./src/auth/session";
import "./src/auth/actions";

const port = Number(process.env.PORT) || 3000;

Bun.serve({
  hostname: "0.0.0.0",
  port,
  fetch: async (req: Request) => {
    const pathname = new URL(req.url).pathname;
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

console.log(`Server is running on http://0.0.0.0:${port}`);
