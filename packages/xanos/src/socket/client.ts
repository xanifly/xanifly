export type SocketStatus = "connected" | "connecting" | "offline";

export type SocketScope = "org" | "admin";

export type SocketTargetOptions = {
  /** Override active orgId (useful for admins acting inside a specific org). */
  orgId?: number | null;
  /** Force room scope ("org" or "admin"). Defaults automatically from context. */
  scope?: SocketScope;
};

export type SocketEmitOptions = SocketTargetOptions & {
  /** Also deliver this event back to the sender socket (default: false). */
  includeSelf?: boolean;
};

export type SocketEventMeta = {
  room: string;
  rawRoom: string;
  event: string;
  senderUserId: number | null;
  ts: number;
};

export type SocketHandler<T = any> = (
  data: T,
  meta: SocketEventMeta,
) => void;

type ContextState = {
  userId: number | null;
  orgId: number | null;
  isAdmin: boolean;
  path: string;
};

type JoinedRoomEntry = {
  room: string;
  orgId?: number | null;
  scope?: SocketScope;
};

class SocketClient {
  private ws: WebSocket | null = null;
  private statusState: SocketStatus = "offline";
  private context: ContextState = {
    userId: null,
    orgId: null,
    isAdmin: false,
    path: "/ws",
  };
  private listeners = new Map<string, Set<SocketHandler>>();
  private statusListeners = new Set<(status: SocketStatus) => void>();
  private joinedRooms = new Map<string, JoinedRoomEntry>();
  private token: string | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private manuallyClosed = false;

  private setStatus(next: SocketStatus) {
    if (this.statusState === next) return;
    this.statusState = next;
    for (const cb of this.statusListeners) cb(next);
  }

  private getRoomKey(room: string, options?: SocketTargetOptions): string {
    const scope = options?.scope ?? "";
    const orgId = options?.orgId ?? "";
    return `${scope}:${orgId}:${room}`;
  }

  private buildWsUrl(): string {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}${this.context.path}`;
  }

  private sendRaw(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private sendAuth() {
    this.sendRaw({
      action: "auth",
      userId: this.context.userId,
      orgId: this.context.orgId,
      isAdmin: this.context.isAdmin,
      token: this.token,
    });
  }

  /** Called internally by `<SocketHost />` when user or active org changes. */
  setContext(next: Partial<ContextState>) {
    const prevUserId = this.context.userId;
    const prevOrgId = this.context.orgId;
    const prevAdmin = this.context.isAdmin;

    this.context = {
      ...this.context,
      ...next,
    };

    if (typeof window === "undefined") return;

    if (
      prevUserId !== this.context.userId ||
      prevOrgId !== this.context.orgId ||
      prevAdmin !== this.context.isAdmin
    ) {
      this.token = null;
    }

    if (!this.context.userId) {
      this.disconnect();
      return;
    }

    if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      this.connect();
      return;
    }

    if (
      prevUserId !== this.context.userId ||
      prevOrgId !== this.context.orgId ||
      prevAdmin !== this.context.isAdmin
    ) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.sendAuth();
      }
    }
  }

  connect() {
    if (typeof window === "undefined") return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.manuallyClosed = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.setStatus("connecting");
    const ws = new WebSocket(this.buildWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.setStatus("connected");
      this.sendAuth();
      for (const entry of this.joinedRooms.values()) {
        this.sendRaw({
          action: "join",
          room: entry.room,
          orgId: entry.orgId,
          scope: entry.scope,
        });
      }
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (!msg || typeof msg.event !== "string") return;
        if (msg.event === "pong") return;
        if (msg.event === "socket:ready") {
          this.token = typeof msg.token === "string" ? msg.token : null;
          return;
        }

        const meta: SocketEventMeta = {
          room: String(msg.room ?? ""),
          rawRoom: String(msg.rawRoom ?? msg.room ?? ""),
          event: msg.event,
          senderUserId:
            typeof msg.senderUserId === "number" ? msg.senderUserId : null,
          ts: typeof msg.ts === "number" ? msg.ts : Date.now(),
        };

        const handlers = this.listeners.get(msg.event);
        if (handlers) {
          for (const handler of handlers) {
            handler(msg.data, meta);
          }
        }

        const wildcard = this.listeners.get("*");
        if (wildcard) {
          for (const handler of wildcard) {
            handler(msg.data, meta);
          }
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.setStatus("offline");
      if (this.manuallyClosed || !this.context.userId) return;

      const delay = Math.min(15_000, 1000 * 2 ** this.reconnectAttempt);
      this.reconnectAttempt += 1;
      this.reconnectTimer = setTimeout(() => {
        this.connect();
      }, delay);
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  disconnect() {
    this.manuallyClosed = true;
    this.token = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus("offline");
  }

  /** Join a room. `orgId` is attached automatically from active workspace context. */
  join(room: string, options?: SocketTargetOptions) {
    const clean = room.trim();
    if (!clean) return;
    const key = this.getRoomKey(clean, options);
    this.joinedRooms.set(key, {
      room: clean,
      orgId: options?.orgId,
      scope: options?.scope,
    });
    this.sendRaw({
      action: "join",
      room: clean,
      orgId: options?.orgId,
      scope: options?.scope,
    });
  }

  /** Leave a previously joined room. */
  leave(room: string, options?: SocketTargetOptions) {
    const clean = room.trim();
    if (!clean) return;
    const key = this.getRoomKey(clean, options);
    this.joinedRooms.delete(key);
    this.sendRaw({
      action: "leave",
      room: clean,
      orgId: options?.orgId,
      scope: options?.scope,
    });
  }

  /** Emit a generic event into a room. `orgId` is attached automatically from context. */
  emit(
    room: string,
    event: string,
    data?: unknown,
    options?: SocketEmitOptions,
  ) {
    const cleanRoom = room.trim();
    const cleanEvent = event.trim();
    if (!cleanRoom || !cleanEvent) return;
    this.sendRaw({
      action: "emit",
      room: cleanRoom,
      event: cleanEvent,
      data: data ?? null,
      orgId: options?.orgId,
      scope: options?.scope,
      includeSelf: options?.includeSelf,
      token: this.token,
    });
  }

  /** Subscribe to an event name (or `"*"` for all events). Returns an unsubscribe callback. */
  on<T = any>(event: string, handler: SocketHandler<T>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set<SocketHandler>();
      this.listeners.set(event, set);
    }
    set.add(handler as SocketHandler);
    return () => {
      this.off(event, handler);
    };
  }

  off<T = any>(event: string, handler: SocketHandler<T>) {
    const set = this.listeners.get(event);
    if (!set) return;
    set.delete(handler as SocketHandler);
    if (set.size === 0) this.listeners.delete(event);
  }

  status(): SocketStatus {
    return this.statusState;
  }

  onStatusChange(cb: (status: SocketStatus) => void): () => void {
    this.statusListeners.add(cb);
    return () => {
      this.statusListeners.delete(cb);
    };
  }
}

export const Socket = new SocketClient();
