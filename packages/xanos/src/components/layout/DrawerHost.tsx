import { useSyncExternalStore } from "react";
import { getRegisteredApps } from "@/lib/appRegistry";
import { createPermissionChecker } from "@/lib/permissions";
import { TeamMemberDrawer } from "@/partials/user/settings/TeamMemberFormSheet";
import type { AppDrawerConfig, AppDrawerSize } from "@/types/app";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";

export type DrawerOpenOptions<TResult = any> = {
  title?: string;
  description?: string;
  size?: AppDrawerSize;
  hideHeader?: boolean;
  onSuccess?: (result?: TResult) => void;
  onClose?: () => void;
};

type DrawerEntry = {
  instanceId: string;
  id: string;
  appId: string;
  drawerKey: string;
  config: AppDrawerConfig<any, any>;
  props: Record<string, any>;
  options: DrawerOpenOptions<any>;
  open: boolean;
  closing: boolean;
};

type WorkspaceGuard = {
  installedApps: readonly string[];
  permissions: any;
  isOwner?: boolean;
};

const CLOSE_ANIMATION_MS = 220;

let stack: DrawerEntry[] = [];
let seq = 0;
let workspaceGuard: WorkspaceGuard | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): DrawerEntry[] {
  return stack;
}

const coreDrawers: Record<string, AppDrawerConfig<any, any>> = {
  "team-member": {
    title: "Add Team Member",
    description:
      "Add a staff member or send a login invitation with department, designation, and permissions.",
    className: "w-full sm:max-w-2xl",
    component: TeamMemberDrawer,
  },
};

function resolveDrawerConfig(
  id: string,
): {
  appId: string;
  drawerKey: string;
  config: AppDrawerConfig<any, any>;
} | null {
  const sep = id.indexOf(":");
  if (sep <= 0 || sep >= id.length - 1) return null;
  const appId = id.slice(0, sep);
  const drawerKey = id.slice(sep + 1);
  if (appId === "core") {
    const config = coreDrawers[drawerKey];
    if (!config) return null;
    return { appId, drawerKey, config };
  }
  const app = getRegisteredApps().find((a) => a.id === appId);
  const config = app?.drawers?.[drawerKey];
  if (!app || !config) return null;
  return { appId, drawerKey, config };
}

function sizeToClass(size?: AppDrawerSize): string {
  switch (size) {
    case "sm":
      return "w-full sm:max-w-sm";
    case "md":
      return "w-full sm:max-w-md";
    case "lg":
      return "w-full sm:max-w-xl";
    case "xl":
      return "w-full sm:max-w-3xl";
    case "full":
      return "w-full sm:max-w-[92vw]";
    default:
      return "w-full sm:max-w-lg";
  }
}

function removeEntry(instanceId: string) {
  const target = stack.find((e) => e.instanceId === instanceId);
  if (!target) return;
  stack = stack.filter((e) => e.instanceId !== instanceId);
  emit();
  target.options.onClose?.();
}

export const Drawer = {
  /**
   * Open a registered app drawer by `"appId:drawerKey"` from anywhere in the app.
   * Multiple drawers can be open simultaneously and stack cleanly.
   */
  open<TProps = Record<string, any>, TResult = any>(
    id: string,
    props?: TProps,
    options?: DrawerOpenOptions<TResult>,
  ): string | null {
    const resolved = resolveDrawerConfig(id);
    if (!resolved) {
      toast.add({
        title: `Drawer "${id}" is not registered.`,
        type: "error",
      });
      return null;
    }

    if (workspaceGuard) {
      const checker = createPermissionChecker(workspaceGuard.permissions, {
        isOwner: workspaceGuard.isOwner,
        installedApps: [...workspaceGuard.installedApps],
      });
      if (
        resolved.appId !== "core" &&
        !workspaceGuard.installedApps.includes(resolved.appId)
      ) {
        toast.add({
          title: `App "${resolved.appId}" is not installed in this organization.`,
          type: "error",
        });
        return null;
      }
      if (
        resolved.config.permission &&
        !checker.has(`${resolved.appId}.${resolved.config.permission}`)
      ) {
        toast.add({
          title: "You don't have permission to perform this action.",
          type: "error",
        });
        return null;
      }
    }

    seq += 1;
    const instanceId = `drawer_${seq}_${Date.now()}`;
    const entry: DrawerEntry = {
      instanceId,
      id,
      appId: resolved.appId,
      drawerKey: resolved.drawerKey,
      config: resolved.config,
      props: (props ?? {}) as Record<string, any>,
      options: (options ?? {}) as DrawerOpenOptions<any>,
      open: false,
      closing: false,
    };

    stack = [...stack, entry];
    emit();

    // Flip open on the next animation frame so Sheet plays its slide-in animation.
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        if (!stack.some((e) => e.instanceId === instanceId && !e.closing))
          return;
        stack = stack.map((e) =>
          e.instanceId === instanceId ? { ...e, open: true } : e,
        );
        emit();
      });
    } else {
      stack = stack.map((e) =>
        e.instanceId === instanceId ? { ...e, open: true } : e,
      );
      emit();
    }

    return instanceId;
  },

  /**
   * Close the top-most drawer, or a specific instance by `instanceId`, with slide-out animation.
   */
  close(instanceId?: string): void {
    if (stack.length === 0) return;
    const target = instanceId
      ? stack.find((e) => e.instanceId === instanceId)
      : [...stack].reverse().find((e) => !e.closing);
    if (!target || target.closing) return;

    stack = stack.map((e) =>
      e.instanceId === target.instanceId
        ? { ...e, open: false, closing: true }
        : e,
    );
    emit();

    setTimeout(() => {
      removeEntry(target.instanceId);
    }, CLOSE_ANIMATION_MS);
  },

  /**
   * Close all open drawers on the stack.
   */
  closeAll(): void {
    if (stack.length === 0) return;
    const ids = stack.filter((e) => !e.closing).map((e) => e.instanceId);
    if (ids.length === 0) return;

    stack = stack.map((e) =>
      ids.includes(e.instanceId) ? { ...e, open: false, closing: true } : e,
    );
    emit();

    setTimeout(() => {
      for (let i = ids.length - 1; i >= 0; i--) {
        removeEntry(ids[i]!);
      }
    }, CLOSE_ANIMATION_MS);
  },

  /**
   * Check whether a specific drawer ID (or any drawer) is currently open.
   */
  isOpen(id?: string): boolean {
    if (!id) return stack.some((e) => !e.closing);
    return stack.some((e) => e.id === id && !e.closing);
  },

  /**
   * Internal helper used by `DrawerHost` to keep workspace permission guards in sync.
   */
  _setWorkspaceGuard(guard: WorkspaceGuard | null): void {
    workspaceGuard = guard;
  },
};

export function DrawerHost({
  installedApps,
  permissions,
  isOwner,
}: {
  installedApps?: readonly string[];
  permissions?: any;
  isOwner?: boolean;
}) {
  if (installedApps) {
    Drawer._setWorkspaceGuard({ installedApps, permissions, isOwner });
  } else {
    Drawer._setWorkspaceGuard(null);
  }

  const entries = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return (
    <>
      {entries.map((entry, idx) => {
        const Component = entry.config.component;
        const title = entry.options.title ?? entry.config.title;
        const description =
          entry.options.description ?? entry.config.description;
        const size = entry.options.size ?? entry.config.size;
        const hideHeader =
          entry.options.hideHeader ?? entry.config.hideHeader ?? !title;

        const closeSelf = () => Drawer.close(entry.instanceId);
        const successSelf = (result?: any) => {
          entry.options.onSuccess?.(result);
          Drawer.close(entry.instanceId);
        };

        return (
          <Sheet
            key={entry.instanceId}
            open={entry.open}
            onOpenChange={(nextOpen) => {
              if (!nextOpen) closeSelf();
            }}
          >
            <SheetContent
              side="right"
              showCloseButton={entry.config.showCloseButton ?? true}
              className={`flex flex-col gap-0 p-0 ${entry.config.className ?? sizeToClass(size)}`}
              style={{ zIndex: 50 + idx * 10 }}
            >
              {!hideHeader && (
                <SheetHeader className="shrink-0 border-b px-5 py-4 pr-12">
                  <SheetTitle className="text-base">{title}</SheetTitle>
                  {description && (
                    <SheetDescription className="text-xs">
                      {description}
                    </SheetDescription>
                  )}
                </SheetHeader>
              )}
              <div className="min-h-0 flex-1 overflow-hidden">
                <Component
                  open={entry.open}
                  props={entry.props}
                  close={closeSelf}
                  success={successSelf}
                />
              </div>
            </SheetContent>
          </Sheet>
        );
      })}
    </>
  );
}
