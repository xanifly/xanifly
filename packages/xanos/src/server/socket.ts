import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Server, IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocket, WebSocketServer } from "ws";
import { OrganizationModel, UserModel, UserOrganizationModel } from "../db";
import type { XanosSocketOption } from "./types";

type ClientMeta = {
  userId: number | null;
  orgId: number | null;
  isAdmin: boolean;
  isAlive: boolean;
  rooms: Set<string>;
};

type SocketTokenPayload = {
  userId: number;
  orgId: number | null;
  isAdmin: boolean;
  exp: number;
};

type ClientPacket =
  | {
      action: "auth";
      userId?: number | null;
      orgId?: number | null;
      isAdmin?: boolean;
      token?: string | null;
    }
  | {
      action: "join" | "leave";
      room: string;
      orgId?: number | null;
      scope?: "org" | "admin";
      token?: string | null;
    }
  | {
      action: "emit";
      room: string;
      event: string;
      data?: unknown;
      orgId?: number | null;
      scope?: "org" | "admin";
      includeSelf?: boolean;
      token?: string | null;
    }
  | { action: "ping" };

const TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
const CACHE_TTL_MS = 60_000;
const EPHEMERAL_SECRET = randomBytes(32).toString("hex");

function getSigningSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SECRET;
}

function signSocketToken(payload: Omit<SocketTokenPayload, "exp">): string {
  const fullPayload: SocketTokenPayload = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySocketToken(token: unknown): SocketTokenPayload | null {
  if (typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SocketTokenPayload;
    if (!parsed || typeof parsed.userId !== "number" || parsed.userId <= 0) {
      return null;
    }
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const adminCache = new Map<number, { value: boolean; expiresAt: number }>();
const orgAccessCache = new Map<string, { value: boolean; expiresAt: number }>();

const rooms = new Map<string, Set<WebSocket>>();
const clientMetaMap = new WeakMap<WebSocket, ClientMeta>();
let activeWss: WebSocketServer | null = null;

function safeSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function addSocketToRoom(room: string, ws: WebSocket, meta: ClientMeta) {
  let set = rooms.get(room);
  if (!set) {
    set = new Set<WebSocket>();
    rooms.set(room, set);
  }
  set.add(ws);
  meta.rooms.add(room);
}

function removeSocketFromRoom(room: string, ws: WebSocket, meta: ClientMeta) {
  const set = rooms.get(room);
  if (set) {
    set.delete(ws);
    if (set.size === 0) rooms.delete(room);
  }
  meta.rooms.delete(room);
}

function cleanupSocket(ws: WebSocket) {
  const meta = clientMetaMap.get(ws);
  if (!meta) return;
  for (const room of meta.rooms) {
    const set = rooms.get(room);
    if (set) {
      set.delete(ws);
      if (set.size === 0) rooms.delete(room);
    }
  }
  meta.rooms.clear();
}

async function checkIsAdmin(userId: number): Promise<boolean> {
  if (!userId || userId <= 0) return false;
  const cached = adminCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  try {
    const user: any = await UserModel.findById(userId);
    const value = Boolean(
      user && user.type === "admin" && user.status !== "suspended",
    );
    adminCache.set(userId, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
  } catch {
    return false;
  }
}

async function checkOrgAccess(
  userId: number,
  orgId: number,
  isAdmin: boolean,
): Promise<boolean> {
  if (isAdmin) return true;
  if (!userId || userId <= 0 || !orgId || orgId <= 0) return false;
  const key = `${userId}:${orgId}`;
  const cached = orgAccessCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  try {
    const [org, membership] = await Promise.all([
      OrganizationModel.findOne({ where: { id: orgId, owner: userId } }),
      UserOrganizationModel.findOne({
        where: { organization: orgId, user: userId },
      }),
    ]);
    const value = Boolean(org || membership);
    orgAccessCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
  } catch {
    return false;
  }
}

function resolveRoomKey(
  rawRoom: string,
  meta: ClientMeta,
  requestedOrgId?: number | null,
  requestedScope?: "org" | "admin",
): {
  scopedRoom: string;
  requiredScope: "org" | "admin";
  targetOrgId: number | null;
} | null {
  const cleanRoom = String(rawRoom ?? "").trim();
  if (!cleanRoom) return null;

  if (requestedScope === "admin") {
    return {
      scopedRoom: `admin:${cleanRoom}`,
      requiredScope: "admin",
      targetOrgId: null,
    };
  }

  const targetOrgId =
    requestedOrgId && Number(requestedOrgId) > 0
      ? Number(requestedOrgId)
      : meta.orgId && meta.orgId > 0
        ? meta.orgId
        : null;

  if (targetOrgId) {
    return {
      scopedRoom: `org:${targetOrgId}:${cleanRoom}`,
      requiredScope: "org",
      targetOrgId,
    };
  }

  if (meta.isAdmin) {
    return {
      scopedRoom: `admin:${cleanRoom}`,
      requiredScope: "admin",
      targetOrgId: null,
    };
  }

  return null;
}

function broadcastToScopedRoom(
  scopedRoom: string,
  payload: Record<string, unknown>,
  excludeSocket?: WebSocket,
) {
  const set = rooms.get(scopedRoom);
  if (!set || set.size === 0) return;
  const encoded = JSON.stringify(payload);
  for (const client of set) {
    if (excludeSocket && client === excludeSocket) continue;
    if (client.readyState === WebSocket.OPEN) {
      client.send(encoded);
    }
  }
}

/**
 * Server-side helpers to broadcast events into org/admin/custom rooms
 * from webhooks, cron jobs, or API handlers.
 * (Can later be backed by Redis Pub/Sub for multi-instance scaling without changing callers.)
 */
export const SocketServer = {
  emitToScopedRoom(scopedRoom: string, event: string, data?: unknown) {
    broadcastToScopedRoom(scopedRoom, {
      room: scopedRoom,
      rawRoom: scopedRoom,
      event,
      data: data ?? null,
      senderUserId: null,
      ts: Date.now(),
    });
  },
  emitToOrg(orgId: number, room: string, event: string, data?: unknown) {
    const scopedRoom = `org:${orgId}:${room}`;
    broadcastToScopedRoom(scopedRoom, {
      room: scopedRoom,
      rawRoom: room,
      event,
      data: data ?? null,
      senderUserId: null,
      ts: Date.now(),
    });
  },
  emitToAdmin(room: string, event: string, data?: unknown) {
    const scopedRoom = `admin:${room}`;
    broadcastToScopedRoom(scopedRoom, {
      room: scopedRoom,
      rawRoom: room,
      event,
      data: data ?? null,
      senderUserId: null,
      ts: Date.now(),
    });
  },
  getRoomSize(scopedRoom: string): number {
    return rooms.get(scopedRoom)?.size ?? 0;
  },
};

export function normalizeSocketOption(
  option?: XanosSocketOption,
): { enabled: boolean; path: string } {
  if (option === false) return { enabled: false, path: "/ws" };
  return {
    enabled: option?.enabled !== false,
    path: option?.path ?? "/ws",
  };
}

/**
 * Attaches the generic org/admin-scoped WebSocket relay hub to the HTTP server.
 * Issues a stateless HMAC-SHA256 token on `auth` so subsequent `emit` and
 * reconnect operations require zero database queries.
 */
export function mountSocketServer(
  server: Server,
  option?: XanosSocketOption,
): WebSocketServer | null {
  const cfg = normalizeSocketOption(option);
  if (!cfg.enabled) return null;

  const wss = new WebSocketServer({ noServer: true });
  activeWss = wss;

  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    try {
      const host = req.headers.host || "localhost";
      const url = new URL(req.url || "/", `http://${host}`);
      if (url.pathname !== cfg.path) {
        return; // Let other upgrade handlers (e.g. Vite HMR) handle it
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (ws: WebSocket) => {
    const meta: ClientMeta = {
      userId: null,
      orgId: null,
      isAdmin: false,
      isAlive: true,
      rooms: new Set<string>(),
    };
    clientMetaMap.set(ws, meta);

    ws.on("pong", () => {
      meta.isAlive = true;
    });

    ws.on("message", async (raw) => {
      let msg: ClientPacket;
      try {
        msg = JSON.parse(String(raw)) as ClientPacket;
      } catch {
        safeSend(ws, { event: "socket:error", message: "Invalid JSON packet" });
        return;
      }

      if (!msg || typeof msg !== "object" || !("action" in msg)) return;

      if (msg.action === "ping") {
        safeSend(ws, { event: "pong" });
        return;
      }

      if (msg.action === "auth") {
        const nextUserId =
          msg.userId && Number(msg.userId) > 0 ? Number(msg.userId) : null;
        const requestedOrgId =
          msg.orgId && Number(msg.orgId) > 0 ? Number(msg.orgId) : null;

        // Fast path: verify existing HMAC token with ZERO DB queries
        const verified = verifySocketToken(msg.token);
        if (
          verified &&
          verified.userId === nextUserId &&
          (verified.orgId === requestedOrgId || verified.isAdmin)
        ) {
          meta.userId = verified.userId;
          meta.isAdmin = verified.isAdmin;
          meta.orgId = verified.isAdmin ? requestedOrgId : verified.orgId;
          safeSend(ws, {
            event: "socket:ready",
            userId: meta.userId,
            orgId: meta.orgId,
            isAdmin: meta.isAdmin,
            token: msg.token,
          });
          return;
        }

        // First auth (or expired/changed org): verify once against DB & issue token
        const verifiedAdmin = nextUserId
          ? await checkIsAdmin(nextUserId)
          : false;
        const canAccessOrg =
          nextUserId && requestedOrgId
            ? await checkOrgAccess(nextUserId, requestedOrgId, verifiedAdmin)
            : false;

        meta.userId = nextUserId;
        meta.isAdmin = verifiedAdmin;
        meta.orgId = canAccessOrg ? requestedOrgId : null;

        const token = meta.userId
          ? signSocketToken({
              userId: meta.userId,
              orgId: meta.orgId,
              isAdmin: meta.isAdmin,
            })
          : null;

        safeSend(ws, {
          event: "socket:ready",
          userId: meta.userId,
          orgId: meta.orgId,
          isAdmin: meta.isAdmin,
          token,
        });
        return;
      }

      if (msg.action === "join" || msg.action === "leave") {
        const resolved = resolveRoomKey(msg.room, meta, msg.orgId, msg.scope);
        if (!resolved) {
          safeSend(ws, {
            event: "socket:error",
            message: "Cannot resolve room scope (missing auth or org context).",
          });
          return;
        }

        if (msg.action === "leave") {
          removeSocketFromRoom(resolved.scopedRoom, ws, meta);
          return;
        }

        if (resolved.requiredScope === "admin") {
          if (!meta.isAdmin) {
            safeSend(ws, {
              event: "socket:error",
              message: "Forbidden: admin scope required.",
            });
            return;
          }
        } else if (
          resolved.targetOrgId &&
          !meta.isAdmin &&
          meta.orgId !== resolved.targetOrgId
        ) {
          // Only hits DB when joining a DIFFERENT org room than the already-verified token orgId
          const allowed = await checkOrgAccess(
            meta.userId ?? 0,
            resolved.targetOrgId,
            meta.isAdmin,
          );
          if (!allowed) {
            safeSend(ws, {
              event: "socket:error",
              message: "Forbidden: no access to requested organization room.",
            });
            return;
          }
        }

        addSocketToRoom(resolved.scopedRoom, ws, meta);
        return;
      }

      if (msg.action === "emit") {
        if (!msg.event || typeof msg.event !== "string") return;

        // Stateless verification: use token if provided, otherwise verified socket meta (ZERO DB queries)
        const verified = msg.token ? verifySocketToken(msg.token) : null;
        const effectiveMeta: ClientMeta = verified
          ? {
              ...meta,
              userId: verified.userId,
              isAdmin: verified.isAdmin,
              orgId: meta.orgId ?? verified.orgId,
            }
          : meta;

        const resolved = resolveRoomKey(
          msg.room,
          effectiveMeta,
          msg.orgId,
          msg.scope,
        );
        if (!resolved) {
          safeSend(ws, {
            event: "socket:error",
            message: "Cannot emit without valid room scope.",
          });
          return;
        }

        if (resolved.requiredScope === "admin" && !effectiveMeta.isAdmin) {
          safeSend(ws, {
            event: "socket:error",
            message: "Forbidden: admin scope required.",
          });
          return;
        }

        if (resolved.requiredScope === "org" && resolved.targetOrgId) {
          const isAuthorized =
            effectiveMeta.isAdmin ||
            effectiveMeta.orgId === resolved.targetOrgId ||
            meta.rooms.has(resolved.scopedRoom);
          if (!isAuthorized) {
            safeSend(ws, {
              event: "socket:error",
              message: "Forbidden: no access to requested organization room.",
            });
            return;
          }
        }

        broadcastToScopedRoom(
          resolved.scopedRoom,
          {
            room: resolved.scopedRoom,
            rawRoom: msg.room,
            event: msg.event,
            data: msg.data ?? null,
            senderUserId: effectiveMeta.userId,
            ts: Date.now(),
          },
          msg.includeSelf ? undefined : ws,
        );
      }
    });

    ws.on("close", () => cleanupSocket(ws));
    ws.on("error", () => cleanupSocket(ws));
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const meta = clientMetaMap.get(ws);
      if (!meta) continue;
      if (!meta.isAlive) {
        cleanupSocket(ws);
        ws.terminate();
        continue;
      }
      meta.isAlive = false;
      ws.ping();
    }
  }, 30_000);

  wss.on("close", () => {
    clearInterval(heartbeat);
    rooms.clear();
    if (activeWss === wss) activeWss = null;
  });

  console.log(`Socket WebSocket hub mounted on ${cfg.path}`);
  return wss;
}
