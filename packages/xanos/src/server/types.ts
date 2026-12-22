import type { Server } from "node:http";
import type { Express } from "express";
import type Xansql from "xansql";
import type { ServeOptions } from "xanix/server";

export type XanosXansqlOption =
  | Xansql
  | false
  | {
      db?: Xansql;
      path?: string;
      enabled?: boolean;
    };

export type XanosUploadsOption =
  | false
  | {
      dir?: string;
      path?: string;
      enabled?: boolean;
    };

export type XanosSocketOption =
  | false
  | {
      path?: string;
      enabled?: boolean;
    };

export type XanosRoutesOption =
  | ((app: Express) => void | Promise<void>)
  | {
      before?: (app: Express) => void | Promise<void>;
      after?: (app: Express) => void | Promise<void>;
      resolveApp?: ServeOptions["resolveApp"];
      onNotFound?: ServeOptions["onNotFound"];
      notFound?: ServeOptions["notFound"];
    };

export interface XanosServeOptions {
  /** HTTP port to listen on (default: `Number(process.env.PORT) || 3000`). */
  port?: number;
  /** Host interface to bind (default: `"0.0.0.0"`). */
  host?: string;
  /** Express `trust proxy` setting (default: `true`). */
  trustProxy?: boolean | string | number;
  /** Automatically bind the HTTP server with `app.listen` (default: `true`). */
  listen?: boolean;
  /** Optional existing Express app instance to configure. */
  app?: Express;
  /** Configure the Xansql bridge endpoint (`/api/xansql`) or pass a custom Xansql instance, or `false` to disable. */
  xansql?: XanosXansqlOption;
  /** Configure `/uploads/:filename` static resolution, or `false` to disable. */
  uploads?: XanosUploadsOption;
  /** Configure the generic WebSocket relay hub (`/ws`), or `false` to disable. */
  socket?: XanosSocketOption;
  /** Custom Express routes / hooks and Xanix routing overrides. */
  routes?: XanosRoutesOption;
  /** Shortcut for Xanix `resolveApp` handler. */
  resolveApp?: ServeOptions["resolveApp"];
  /** Shortcut for Xanix `onNotFound` handler. */
  onNotFound?: ServeOptions["onNotFound"];
  /** Shortcut for Xanix `notFound` option. */
  notFound?: ServeOptions["notFound"];
  /** Callback fired after `app.listen` binds. */
  onListen?: (info: {
    port: number;
    host: string;
    app: Express;
    server: Server;
  }) => void;
}

export interface XanosServeResult {
  app: Express;
  server: Server | null;
  db: Xansql | null;
}
