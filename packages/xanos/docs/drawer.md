# `Drawer` & `DrawerHost`

Global stackable slide-over drawer controller backed by `<DrawerHost />` (mounted once in `packages/xanos/app/user/layout.tsx`).

**Import:** `import { Drawer, DrawerHost, type DrawerOpenOptions } from "xanos";`

## Methods

| Method | Signature | Description |
| --- | --- | --- |
| `Drawer.open` | `(id: string, props?: TProps, options?: DrawerOpenOptions<TResult>) => string \| null` | Opens `"appId:drawerKey"` (or built-in `"core:team-member"`). Returns `instanceId` or `null` if unregistered, app not installed, or missing permission. |
| `Drawer.close` | `(instanceId?: string) => void` | Animates out and removes the top-most drawer (or specific `instanceId`). |
| `Drawer.closeAll` | `() => void` | Animates out and closes all stacked drawers. |
| `Drawer.isOpen` | `(id?: string) => boolean` | Returns whether a specific drawer ID (or any drawer) is open. |

## Usage

```ts
import { Drawer } from "xanos";

const instanceId = Drawer.open(
  "orders:create",
  { customerId: 12 },
  {
    title: "Create Order",
    description: "Optional override description",
    size: "lg", // "sm" | "md" | "lg" | "xl" | "full"
    hideHeader: false,
    onSuccess: (result) => reload(),
    onClose: () => {},
  },
);

Drawer.close(instanceId ?? undefined);
```

## Size Presets

| Preset | Class |
| --- | --- |
| `"sm"` | `w-full sm:max-w-sm` |
| `"md"` | `w-full sm:max-w-md` |
| `"lg"` | `w-full sm:max-w-xl` |
| `"xl"` | `w-full sm:max-w-3xl` |
| `"full"` | `w-full sm:max-w-[92vw]` |
| *(default)* | `w-full sm:max-w-lg` |

## Built-In Core Drawers

Core drawers use the `"core:"` prefix and bypass `installedApps` checks:

- **`core:team-member`** — Self-contained Add / Edit Team Member drawer (`TeamMemberDrawer`). See [team-member.md](./team-member.md).

## Registering an App Drawer

App drawers **must return pure content only** (never wrap in `<Sheet>` / `<SheetContent>` — `<DrawerHost />` owns the sheet).

```tsx
import type { AppDrawerComponentProps, AppDrawerConfig } from "xanos";

function MyDrawer({ open, props, close, success }: AppDrawerComponentProps<{ id?: number }, { saved: true }>) {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {/* Body + Footer calling close() or success({ saved: true }) */}
    </div>
  );
}

export const myDrawers: Record<string, AppDrawerConfig<any, any>> = {
  edit: {
    title: "Edit Item",
    size: "md",
    permission: "manage", // checked as "<appId>.manage"
    component: MyDrawer,
  },
};
```
