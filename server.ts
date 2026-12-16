import express from "express";
import { serve } from "xanix/server";
import { toRequest, toResponse } from "xanout/http";
import db from "./xansql/main";
import { Auth } from "./src/auth/session";
import "./src/auth/actions";

const port = Number(process.env.PORT) || 3000;
const app = express();

app.set("trust proxy", true);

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
  }),
);

app.use((_req, res) => {
  res.status(404).send("Not Found");
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Server is running on http://0.0.0.0:${port}`);
});
