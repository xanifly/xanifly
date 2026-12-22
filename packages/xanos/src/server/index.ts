import "../auth/session";
import "../auth/actions";
import express from "express";
import type { XanosServeOptions, XanosServeResult } from "./types";
import { mountUploadsHandler } from "./uploads";
import { mountXansqlBridge, normalizeXansqlOption } from "./xansql";
import { mountXanixRouter } from "./xanix";
import { mountSocketServer, SocketServer } from "./socket";
import { createEventBus, type EventBus, type EventHandler } from "./events";

export { SocketServer, mountSocketServer, createEventBus };
export type { EventBus, EventHandler };
export type {
  XanosSocketOption,
  XanosRoutesOption,
  XanosServeOptions,
  XanosServeResult,
  XanosUploadsOption,
  XanosXansqlOption,
} from "./types";

function isPromiseLike<T>(val: T | Promise<T>): val is Promise<T> {
  return (
    val !== null &&
    typeof val === "object" &&
    typeof (val as Promise<T>).then === "function"
  );
}

/**
 * Configures and starts the Xanos Express + Xanix + Xansql server.
 * All defaults (uploads, `/api/xansql`, auth app resolution, 404 handling) can be customized via options.
 */
export async function serve(
  options: XanosServeOptions = {},
): Promise<XanosServeResult> {
  const port = options.port ?? (Number(process.env.PORT) || 3000);
  const host = options.host ?? "0.0.0.0";
  const app = options.app ?? express();

  app.set("trust proxy", options.trustProxy ?? true);

  mountUploadsHandler(app, options.uploads ?? {});

  const xansqlConfig = normalizeXansqlOption(options.xansql);
  if (xansqlConfig.enabled && xansqlConfig.db) {
    mountXansqlBridge(app, xansqlConfig.db, xansqlConfig.path);
  }

  const routesObj =
    typeof options.routes === "function"
      ? { before: options.routes }
      : (options.routes ?? {});

  if (routesObj.before) {
    const maybePromise = routesObj.before(app);
    if (isPromiseLike(maybePromise)) {
      await maybePromise;
    }
  }

  mountXanixRouter(app, options, routesObj);

  if (routesObj.after) {
    const maybePromise = routesObj.after(app);
    if (isPromiseLike(maybePromise)) {
      await maybePromise;
    }
  }

  app.use((_req, res) => {
    res.status(404).send("Not Found");
  });

  if (options.listen === false) {
    return { app, server: null, db: xansqlConfig.db };
  }

  const server = app.listen(port, host, () => {
    if (options.onListen) {
      options.onListen({ port, host, app, server });
      return;
    }
    console.log(`Server is running on http://${host}:${port}`);
  });

  mountSocketServer(server, options.socket);

  return { app, server, db: xansqlConfig.db };
}

export default serve;
