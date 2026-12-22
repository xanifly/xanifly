export type EventHandler<TPayload = any> = (
  payload: TPayload,
) => void | Promise<void>;

export interface EventBus<TEvents extends Record<string, any>> {
  /** Subscribe to a typed integration event. Returns an unsubscribe callback. */
  on<K extends keyof TEvents>(
    event: K,
    handler: EventHandler<TEvents[K]>,
  ): () => void;

  /** Unsubscribe a previously registered handler. */
  off<K extends keyof TEvents>(
    event: K,
    handler: EventHandler<TEvents[K]>,
  ): void;

  /**
   * Emit a typed event to all registered listeners.
   * Runs handlers sequentially/safely so a single failing listener never
   * breaks webhook responses or other apps.
   */
  emit<K extends keyof TEvents>(
    event: K,
    payload: TEvents[K],
  ): Promise<void>;
}

type GlobalWithBuses = typeof globalThis & {
  __XANOS_EVENT_BUSES__?: Map<string, Map<PropertyKey, Set<EventHandler>>>;
};

function getBusListeners<TEvents extends Record<string, any>>(
  name: string,
): Map<keyof TEvents, Set<EventHandler>> {
  const g = globalThis as GlobalWithBuses;
  const registry =
    g.__XANOS_EVENT_BUSES__ ??
    (g.__XANOS_EVENT_BUSES__ = new Map<
      string,
      Map<PropertyKey, Set<EventHandler>>
    >());
  let listeners = registry.get(name);
  if (!listeners) {
    listeners = new Map<PropertyKey, Set<EventHandler>>();
    registry.set(name, listeners);
  }
  return listeners as Map<keyof TEvents, Set<EventHandler>>;
}

/**
 * Creates a lightweight, one-way, server-side typed EventBus for integrations.
 * Backed by `globalThis` so listeners and emitters stay connected even across
 * bundled SSR chunks or dev HMR reloads.
 *
 * Pattern:
 *   Integration defines & exports its own bus (`export const Facebook = createEventBus<FacebookEvents>("facebook")`).
 *   Integrations ONLY `emit(...)` — they never import any app.
 *   Apps import the integration bus and subscribe with `Facebook.on("message", ...)`.
 */
export function createEventBus<TEvents extends Record<string, any>>(
  name: string,
): EventBus<TEvents> {
  const listeners = getBusListeners<TEvents>(name);

  return {
    on(event, handler) {
      let set = listeners.get(event);
      if (!set) {
        set = new Set<EventHandler>();
        listeners.set(event, set);
      }
      set.add(handler as EventHandler);
      return () => {
        set?.delete(handler as EventHandler);
        if (set && set.size === 0) {
          listeners.delete(event);
        }
      };
    },

    off(event, handler) {
      const set = listeners.get(event);
      if (!set) return;
      set.delete(handler as EventHandler);
      if (set.size === 0) {
        listeners.delete(event);
      }
    },

    async emit(event, payload) {
      const set = listeners.get(event);
      if (!set || set.size === 0) return;

      for (const handler of set) {
        try {
          await handler(payload);
        } catch (err) {
          console.error(
            `[event-bus:${name}] listener failed for "${String(event)}":`,
            err,
          );
        }
      }
    },
  };
}
