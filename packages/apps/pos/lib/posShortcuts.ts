export type PosShortcutId =
  | "complete_sale"
  | "hold_cart"
  | "toggle_held"
  | "clear_cart"
  | "focus_search"
  | "new_customer"
  | "edit_discount"
  | "edit_received"
  | "switch_account"
  | "reprint_last"
  | "open_shift"
  | "qty_plus"
  | "qty_minus"
  | "remove_last"
  | "escape";

export type PosShortcutDef = {
  id: PosShortcutId;
  keys: string;
  label: string;
  description: string;
  group:
    | "Sale & Cart"
    | "Search & Customer"
    | "Discount & Payment"
    | "Quantity"
    | "System";
  defaultEnabled: boolean;
};

export const POS_SHORTCUTS: readonly PosShortcutDef[] = [
  // Sale & Cart
  {
    id: "complete_sale",
    keys: "F2",
    label: "Complete Sale",
    description: "Save the current order and print the receipt immediately.",
    group: "Sale & Cart",
    defaultEnabled: true,
  },
  {
    id: "hold_cart",
    keys: "F4",
    label: "Hold Cart",
    description: "Park the current cart so you can serve another customer.",
    group: "Sale & Cart",
    defaultEnabled: true,
  },
  {
    id: "toggle_held",
    keys: "F8",
    label: "Held Carts Drawer",
    description: "Open or close the right-side drawer of parked carts.",
    group: "Sale & Cart",
    defaultEnabled: true,
  },
  {
    id: "clear_cart",
    keys: "F9",
    label: "Clear Cart",
    description: "Remove all items from the current cart.",
    group: "Sale & Cart",
    defaultEnabled: true,
  },

  // Search & Customer
  {
    id: "focus_search",
    keys: "/",
    label: "Focus Product Search",
    description: "Jump straight to the barcode / product search input.",
    group: "Search & Customer",
    defaultEnabled: true,
  },
  {
    id: "new_customer",
    keys: "Alt + N",
    label: "New Customer",
    description: "Open the customer creation drawer.",
    group: "Search & Customer",
    defaultEnabled: true,
  },

  // Discount & Payment
  {
    id: "edit_discount",
    keys: "F5",
    label: "Edit Discount",
    description: "Open and focus the inline Discount editor.",
    group: "Discount & Payment",
    defaultEnabled: true,
  },
  {
    id: "edit_received",
    keys: "F6",
    label: "Edit Received / Due",
    description:
      "Open the Received editor (when a registered customer is selected).",
    group: "Discount & Payment",
    defaultEnabled: true,
  },
  {
    id: "switch_account",
    keys: "Alt + 1..9",
    label: "Switch Deposit Account",
    description: "Quickly select the 1st, 2nd, 3rd… Finance account.",
    group: "Discount & Payment",
    defaultEnabled: true,
  },
  {
    id: "reprint_last",
    keys: "F10",
    label: "Reprint Last Receipt",
    description: "Print the most recently completed sale receipt again.",
    group: "Discount & Payment",
    defaultEnabled: true,
  },

  // Quantity
  {
    id: "qty_plus",
    keys: "+",
    label: "Increase Last Item Qty",
    description: "Add 1 to the last product in the cart.",
    group: "Quantity",
    defaultEnabled: true,
  },
  {
    id: "qty_minus",
    keys: "-",
    label: "Decrease Last Item Qty",
    description: "Subtract 1 from the last product in the cart.",
    group: "Quantity",
    defaultEnabled: true,
  },
  {
    id: "remove_last",
    keys: "Delete",
    label: "Remove Last Item",
    description: "Remove the last product added to the cart.",
    group: "Quantity",
    defaultEnabled: true,
  },

  // System
  {
    id: "open_shift",
    keys: "F7",
    label: "Open / Close Shift",
    description: "Toggle the register shift dialog.",
    group: "System",
    defaultEnabled: true,
  },
  {
    id: "escape",
    keys: "Esc",
    label: "Clear / Close",
    description: "Clear product search or close active inline editors.",
    group: "System",
    defaultEnabled: true,
  },
];

const STORAGE_KEY = "xanos_pos_shortcuts_v1";

export type PosShortcutPrefs = Record<PosShortcutId, boolean>;

export function getDefaultShortcutPrefs(): PosShortcutPrefs {
  const out = {} as PosShortcutPrefs;
  for (const s of POS_SHORTCUTS) out[s.id] = s.defaultEnabled;
  return out;
}

export function getPosShortcutPrefs(): PosShortcutPrefs {
  const defaults = getDefaultShortcutPrefs();
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return defaults;
    for (const s of POS_SHORTCUTS) {
      if (typeof parsed[s.id] === "boolean") {
        defaults[s.id] = parsed[s.id];
      }
    }
    return defaults;
  } catch {
    return defaults;
  }
}

export function savePosShortcutPrefs(
  patch: Partial<PosShortcutPrefs>,
): PosShortcutPrefs {
  const next: PosShortcutPrefs = { ...getPosShortcutPrefs(), ...patch };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function resetPosShortcutPrefs(): PosShortcutPrefs {
  const next = getDefaultShortcutPrefs();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  return next;
}

export function isPosShortcutEnabled(
  id: PosShortcutId,
  prefs?: PosShortcutPrefs,
): boolean {
  const map = prefs ?? getPosShortcutPrefs();
  return Boolean(map[id]);
}
