import { context, navigate, redirect, states } from "xanix";
import type { AuthUser } from "../auth/session";
import {
  getActiveWorkspaceOrg,
  type WorkspaceOrg,
} from "@/stores/workspaceStore";
import {
  OrganizationAppModel,
  UserOrganizationModel,
  UserSessionModel,
} from "../../xansql/main";

export type AppPermissionDefinition = {
  key: string;
  label: string;
  description: string;
};

export type AppAudience = "organization" | "admin";

export type AppConfig = {
  id: string;
  name: string;
  description?: string;
  icon: string;
  audience: AppAudience;
  requiredPermission: string;
  permissions: readonly AppPermissionDefinition[];
  order?: number;
};

export function defineAppConfig<const T extends AppConfig>(config: T): T {
  return config;
}

export const CORE_ORG_PERMISSIONS: readonly AppPermissionDefinition[] = [
  {
    key: "branches:view",
    label: "View branches",
    description: "View organization branches and branch contact details.",
  },
  {
    key: "branches:manage",
    label: "Manage branches",
    description: "Create, update, and activate or deactivate branches.",
  },
  {
    key: "team:view",
    label: "View team members",
    description: "See staff members and pending organization invitations.",
  },
  {
    key: "team:invite",
    label: "Invite staff",
    description: "Send invitations to new staff members and assign branch access.",
  },
  {
    key: "team:manage",
    label: "Manage team permissions",
    description: "Update staff branch assignments, permissions, and membership status.",
  },
  {
    key: "org:settings",
    label: "Organization settings",
    description: "Customize organization profile, apps, and default preferences.",
  },
] as const;

export const ADMIN_PERMISSIONS: readonly AppPermissionDefinition[] = [
  {
    key: "admin.organizations:view",
    label: "View organizations",
    description: "Inspect registered organizations, owners, and branch counts.",
  },
  {
    key: "admin.organizations:manage",
    label: "Manage organizations",
    description: "Suspend, activate, or modify organization statuses.",
  },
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

  const activeOrg = getActiveWorkspaceOrg();
  if (!activeOrg) {
    return createPermissionChecker([], { isAdmin: false, isOwner: false });
  }

  return createPermissionChecker(activeOrg.permissions ?? [], {
    isAdmin: false,
    isOwner: activeOrg.isOwner,
    installedApps: activeOrg.installedApps ?? [],
  });
}

export type GuardOptions = {
  app?: string;
  permission?: string;
  audience?: AppAudience;
  adminOnly?: boolean;
  redirectTo?: string;
};

export const perm = {
  has: (permission: string) => getCurrentChecker().has(permission),
  hasAny: (permissions: readonly string[]) =>
    getCurrentChecker().hasAny(permissions),
  hasAll: (permissions: readonly string[]) =>
    getCurrentChecker().hasAll(permissions),
  canApp: (appId: string) => getCurrentChecker().canApp(appId),
  isAdmin: () => getCurrentChecker().isAdmin(),
  isOwner: () => getCurrentChecker().isOwner(),
  all: () => getCurrentChecker().all(),
  activeOrg: (): WorkspaceOrg | null => getActiveWorkspaceOrg(),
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

    const [memberships, latestSession] = await Promise.all([
      UserOrganizationModel.find({
        where: { user: user.id, status: "active" },
        select: {
          id: true,
          permissions: true,
          organization: { id: true, owner: true },
        },
        cache: true,
      }),
      UserSessionModel.findOne({
        where: { user: user.id, revokedAt: null },
        order: { id: "desc" },
      }),
    ]);

    const activeMembership =
      (memberships as any[]).find(
        (m) => m.organization?.id === latestSession?.activeOrganization,
      ) ?? (memberships as any[])[0];

    if (!activeMembership?.organization) {
      return navigate("/");
    }

    const orgId = activeMembership.organization.id as number;
    const rawOwner = activeMembership.organization.owner;
    const ownerId =
      typeof rawOwner === "object" && rawOwner !== null
        ? Number(rawOwner.id)
        : Number(rawOwner ?? 0);
    const isOwner = ownerId === user.id;

    if (options.app) {
      const installed = await OrganizationAppModel.exists(
        { organization: orgId, app: options.app },
        { cache: true },
      );
      if (!installed) {
        return context().error(`App "${options.app}" is not installed`, {
          status: 403,
        });
      }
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
