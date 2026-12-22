export type InternalDockAction =
  | { type: "toggle_edit" }
  | { type: "hide_app"; appId: string }
  | { type: "toggle_divider"; appId: string }
  | { type: "show_all" }
  | { type: "reset" }
  | { type: "prefs_updated" };

type Listener = (action: InternalDockAction) => void;
const listeners = new Set<Listener>();

export function dispatchDockAction(action: InternalDockAction) {
  for (const listener of listeners) listener(action);
}

export function subscribeDockAction(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
