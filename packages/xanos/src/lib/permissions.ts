import { context, redirect, states } from "xanix";
import type { AuthUser } from "@/auth/session";
import { getRequiredAppIdsForBusinessType } from "@/config/businessApps";
import { extractOwnerId } from "@/lib/utils";
import {
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
  UserSessionModel,
} from "xanos/db";

import type {
  AppAudience,
  AppConfig,
  AppPermission as PermissionDefinition,
} from "@/types/app";

export type { AppAudience, AppConfig, PermissionDefinition };

export const ADMIN_PERMISSIONS: readonly PermissionDefinition[] = [
  {
    key: "admin.users:view",
    label: "View platform users",
    description: "Browse user accounts, profiles, and verification status.",
  },
  {
    key: "admin.users:manage",
    label: "Manage platform users",
    description: "Update user types, admin permissions, and account status.",
  },
  {
    key: "admin.rates:manage",
    label: "Manage usage rates",
    description: "Configure global and per-user DB and AI usage rates.",
  },
  {
    key: "admin.settings:manage",
    label: "System settings",
    description: "Configure platform-wide settings and security options.",
  },
] as const;

export type ActiveWorkspacePermissionState = {
  organizationId: number;
  permissions: string[];
  isOwner: boolean;
  installedApps: string[];
};

export const WORKSPACE_PERM_STATE_KEY = "_active_workspace_perm";

let clientPermissionSnapshot: ActiveWorkspacePermissionState | null = null;

export function setActiveWorkspacePermissions(
  snapshot: ActiveWorkspacePermissionState | null,
) {
  clientPermissionSnapshot = snapshot;
  try {
    states().set(WORKSPACE_PERM_STATE_KEY, snapshot);
  } catch {
    // Ignore outside request context
  }
}

export type PermissionChecker = {
  has: (permission: string) => boolean;
  hasAny: (permissions: readonly string[]) => boolean;
  hasAll: (permissions: readonly string[]) => boolean;
  canApp: (appId: string) => boolean;
  isAdmin: () => boolean;
  isOwner: () => boolean;
  all: () => readonly string[];
};

function matchesPermission(
  granted: readonly string[],
  required: string,
): boolean {
  if (!required) return true;
  if (granted.includes("*")) return true;
  if (granted.includes(required)) return true;

  const sepIndex = required.indexOf(":");
  if (sepIndex > 0) {
    const scope = required.slice(0, sepIndex);
    if (granted.includes(`${scope}:*`)) {
      return true;
    }
  }
  return false;
}

export function createPermissionChecker(
  grantedPermissions: readonly string[],
  options?: {
    isOwner?: boolean;
    isAdmin?: boolean;
    installedApps?: readonly string[];
  },
): PermissionChecker {
  const isOwner = Boolean(options?.isOwner);
  const isAdmin = Boolean(options?.isAdmin);
  const installedApps = options?.installedApps;

  const has = (permission: string): boolean => {
    if (isOwner) return true;
    return matchesPermission(grantedPermissions, permission);
  };

  return {
    has,
    hasAny: (permissions) => permissions.some((item) => has(item)),
    hasAll: (permissions) => permissions.every((item) => has(item)),
    canApp: (appId) => {
      if (installedApps && !installedApps.includes(appId)) {
        return false;
      }
      return isOwner || has(`${appId}:view`);
    },
    isAdmin: () => isAdmin,
    isOwner: () => isOwner,
    all: () => grantedPermissions,
  };
}

function getSessionUser(): AuthUser | null {
  try {
    const ctx = context();
    const user =
      (states().get("_session_xanix_auth") as AuthUser | undefined) ??
      (ctx.states.get("_session_xanix_auth") as AuthUser | undefined);
    return user ?? null;
  } catch {
    return null;
  }
}

function getWorkspacePermState(): ActiveWorkspacePermissionState | null {
  try {
    const ctx = context();
    const fromStates =
      (states().get(WORKSPACE_PERM_STATE_KEY) as
        | ActiveWorkspacePermissionState
        | undefined) ??
      (ctx.states.get(WORKSPACE_PERM_STATE_KEY) as
        | ActiveWorkspacePermissionState
        | undefined);
    return fromStates ?? clientPermissionSnapshot;
  } catch {
    return clientPermissionSnapshot;
  }
}

function getCurrentChecker(): PermissionChecker {
  const user = getSessionUser();
  if (!user) {
    return createPermissionChecker([], { isOwner: false, isAdmin: false });
  }

  if (user.type === "admin") {
    return createPermissionChecker(user.permissions ?? [], {
      isAdmin: true,
      isOwner: false,
    });
  }

  const activePerm = getWorkspacePermState();
  if (!activePerm) {
    return createPermissionChecker([], { isAdmin: false, isOwner: false });
  }

  return createPermissionChecker(activePerm.permissions ?? [], {
    isAdmin: false,
    isOwner: activePerm.isOwner,
    installedApps: activePerm.installedApps ?? [],
  });
}

export type AppPermissionInput = {
  readonly key: string;
  readonly label: string;
  readonly description: string;
};

export type PermissionOptions<
  TDefs extends readonly AppPermissionInput[] = readonly AppPermissionInput[],
> = {
  app: string;
  audience?: AppAudience;
  permissions: TDefs;
};

export type PermissionKey<TDefs extends readonly AppPermissionInput[]> =
  TDefs[number]["key"];

export type GuardOptions = {
  app?: string;
  permission?: string;
  audience?: AppAudience;
  adminOnly?: boolean;
  redirectTo?: string;
};

export const permission = {
  has: (permission: string) => getCurrentChecker().has(permission),
  hasAny: (permissions: readonly string[]) =>
    getCurrentChecker().hasAny(permissions),
  hasAll: (permissions: readonly string[]) =>
    getCurrentChecker().hasAll(permissions),
  canApp: (appId: string) => getCurrentChecker().canApp(appId),
  isAdmin: () => getCurrentChecker().isAdmin(),
  isOwner: () => getCurrentChecker().isOwner(),
  all: () => getCurrentChecker().all(),
  from: (
    grantedPermissions: readonly string[],
    options?: {
      isOwner?: boolean;
      isAdmin?: boolean;
      installedApps?: readonly string[];
    },
  ) => createPermissionChecker(grantedPermissions, options),
  guard: async (options: GuardOptions = {}) => {
    const user = getSessionUser();
    if (!user) {
      return redirect(options.redirectTo ?? "/");
    }

    if (options.adminOnly && user.type !== "admin") {
      return context().error("Admin access required", { status: 403 });
    }

    if (options.audience === "admin" && user.type !== "admin") {
      return context().error("Admin access required", { status: 403 });
    }

    if (options.audience === "organization" && user.type !== "user") {
      return context().error("Organization workspace access required", {
        status: 403,
      });
    }

    if (user.type === "admin") {
      if (
        options.permission &&
        !matchesPermission(user.permissions ?? [], options.permission)
      ) {
        return context().error(
          "You do not have permission to access this module",
          { status: 403 },
        );
      }
      return undefined;
    }

    const ctx = context();
    const orgOid = ctx.params.get("org");
    const branchBid = ctx.params.get("branch")?.trim() ?? null;

    let orgRow: any = null;
    if (orgOid) {
      orgRow = await OrganizationModel.findOne({
        where: { oid: orgOid, status: "active" },
        cache: true,
      });
    }

    let activeMembership: any = null;
    if (orgRow) {
      const memberships = (await UserOrganizationModel.find({
        where: { user: user.id, organization: orgRow.id, status: "active" },
        select: {
          id: true,
          permissions: true,
          isDefault: true,
          branch: { id: true, bid: true },
          organization: { id: true, owner: true, businessType: true },
        },
        order: { isDefault: "desc", id: "asc" },
        cache: true,
      })) as any[];
      activeMembership =
        (branchBid
          ? memberships.find(
              (m) =>
                typeof m.branch === "object" &&
                m.branch !== null &&
                String(m.branch.bid) === branchBid,
            )
          : undefined) ??
        memberships.find((m) => Boolean(m.isDefault)) ??
        memberships[0] ??
        null;
    } else {
      const [memberships, latestSession] = await Promise.all([
        UserOrganizationModel.find({
          where: { user: user.id, status: "active" },
          select: {
            id: true,
            permissions: true,
            organization: { id: true, owner: true, businessType: true },
          },
          cache: true,
        }),
        UserSessionModel.findOne({
          where: { user: user.id, revokedAt: null },
          order: { id: "desc" },
        }),
      ]);

      activeMembership =
        (memberships as any[]).find(
          (m) => m.organization?.id === latestSession?.activeOrganization,
        ) ?? (memberships as any[])[0];
    }

    if (!activeMembership?.organization) {
      return redirect("/");
    }

    const orgId = Number(activeMembership.organization.id);
    const ownerId = extractOwnerId(activeMembership.organization.owner);
    const isOwner = ownerId === user.id;

    const orgApps = await OrganizationAppModel.find({
      where: { organization: orgId },
      cache: true,
    });
    const requiredApps = getRequiredAppIdsForBusinessType(
      String(activeMembership.organization.businessType ?? ""),
    );
    const installedApps = Array.from(
      new Set([
        ...requiredApps,
        ...(orgApps as any[]).map((r) => String(r.app)),
      ]),
    );

    setActiveWorkspacePermissions({
      organizationId: orgId,
      permissions: isOwner
        ? ["*"]
        : ((activeMembership.permissions as string[]) ?? []),
      isOwner,
      installedApps,
    });

    if (options.app && !installedApps.includes(options.app)) {
      return context().error(`App "${options.app}" is not installed`, {
        status: 403,
      });
    }

    if (options.permission && !isOwner) {
      const granted = (activeMembership.permissions as string[]) ?? [];
      if (!matchesPermission(granted, options.permission)) {
        return context().error(
          "You do not have permission to access this module",
          { status: 403 },
        );
      }
    }

    return undefined;
  },
};

export class Permission<
  const TDefs extends readonly AppPermissionInput[] = readonly AppPermissionInput[],
> {
  readonly app: string;
  readonly audience: AppAudience;
  readonly #defs: readonly TDefs[number][];
  readonly #normalized: readonly PermissionDefinition[];

  constructor(options: PermissionOptions<TDefs>) {
    this.app = options.app;
    this.audience = options.audience ?? "organization";
    this.#defs = options.permissions;
    this.#normalized = options.permissions.map((item) => ({
      key: this.#normalizeKey(item.key),
      label: item.label,
      description: item.description,
    }));
  }

  #normalizeKey(raw: string): string {
    return raw.includes(":") ? raw : `${this.app}:${raw}`;
  }

  definitions(): readonly PermissionDefinition[] {
    return this.#normalized;
  }

  key(name: PermissionKey<TDefs>): string {
    return this.#normalizeKey(name);
  }

  has(name: PermissionKey<TDefs>): boolean {
    return permission.has(this.key(name));
  }

  hasAny(names: readonly PermissionKey<TDefs>[]): boolean {
    return permission.hasAny(names.map((n) => this.key(n)));
  }

  hasAll(names: readonly PermissionKey<TDefs>[]): boolean {
    return permission.hasAll(names.map((n) => this.key(n)));
  }

  canAccess(): boolean {
    if (this.audience === "admin") {
      return permission.isAdmin() && permission.has(`${this.app}:view`);
    }
    return permission.canApp(this.app);
  }

  map(): Record<PermissionKey<TDefs>, boolean> {
    const out = {} as Record<PermissionKey<TDefs>, boolean>;
    for (const def of this.#defs) {
      const k = def.key as PermissionKey<TDefs>;
      out[k] = this.has(k);
    }
    return out;
  }

  guard(
    name?: PermissionKey<TDefs>,
    options?: { redirectTo?: string },
  ): Promise<Response | void> {
    const resolvedPermission = name
      ? this.key(name)
      : this.#normalized.some((item) => item.key === `${this.app}:view`)
        ? `${this.app}:view`
        : undefined;

    return permission.guard({
      app: this.audience === "admin" ? undefined : this.app,
      audience: this.audience,
      permission: resolvedPermission,
      adminOnly: this.audience === "admin",
      redirectTo: options?.redirectTo,
    });
  }
}
