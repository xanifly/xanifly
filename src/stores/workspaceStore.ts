import { Store } from "react-rock";

import { xv } from "xanv";
import {
  BranchModel,
  NotificationModel,
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
  UserSessionModel,
  WalletModel,
} from "../../xansql/main";
import {
  getDefaultAppIdsForBusinessType,
  isValidBusinessType,
} from "@/config/businessApps";

export type WorkspaceOrg = {
  id: number;
  name: string;
  slug: string;
  businessType: string;
  logo: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  currency: string;
  timezone: string;
  owner: number;
  isOwner: boolean;
  branchId: number;
  branchName: string;
  branchCode: string;
  permissions: string[];
  installedApps: string[];
};

export type WorkspaceWallet = {
  balance: number;
  currency: string;
  status: "active" | "low" | "empty";
  lowBalanceThreshold: number;
};

export const workspaceStore = new Store(
  {
    id: xv.number(),
    name: xv.string(),
    slug: xv.string(),
    businessType: xv.string(),
    logo: xv.string().nullable(),
    email: xv.string().nullable(),
    phone: xv.string().nullable(),
    address: xv.string().nullable(),
    currency: xv.string(),
    timezone: xv.string(),
    owner: xv.number(),
    isOwner: xv.boolean(),
    branchId: xv.number(),
    branchName: xv.string(),
    branchCode: xv.string(),
    permissions: xv.array(xv.string()),
    installedApps: xv.array(xv.string()),
  },
  {
    loaded: xv.boolean().default(false),
    activeOrgId: xv.number().nullable().optional(),
    activeBranchId: xv.number().nullable().optional(),
    wallet: xv
      .object({
        balance: xv.number(),
        currency: xv.string(),
        status: xv.enum(["active", "low", "empty"]),
        lowBalanceThreshold: xv.number(),
      })
      .nullable()
      .optional(),
    unreadNotifications: xv.number().default(0),
  },
);

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `org-${Date.now().toString(36)}`;
}

export function getActiveWorkspaceOrg(): WorkspaceOrg | null {
  const rows = workspaceStore.rows as WorkspaceOrg[];
  if (!rows.length) return null;
  const activeId = workspaceStore.getMeta("activeOrgId");
  return rows.find((o) => o.id === activeId) ?? rows[0] ?? null;
}

export async function loadWorkspace(
  userId: number,
  userType: "admin" | "user",
  useCache = true,
) {
  const [walletRow, unreadCount, latestSession, memberships] =
    await Promise.all([
      WalletModel.findOne({ where: { user: userId }, cache: useCache }),
      NotificationModel.count({ user: userId, readAt: null }, { cache: useCache }),
      userType === "user"
        ? UserSessionModel.findOne({
            where: { user: userId, revokedAt: null },
            order: { id: "desc" },
          })
        : Promise.resolve(null),
      userType === "user"
        ? UserOrganizationModel.find({
            where: { user: userId, status: "active" },
            select: {
              id: true,
              permissions: true,
              organization: {
                id: true,
                name: true,
                slug: true,
                businessType: true,
                logo: true,
                email: true,
                phone: true,
                address: true,
                currency: true,
                timezone: true,
                owner: true,
              },
              branch: {
                id: true,
                name: true,
                code: true,
              },
            },
            cache: useCache,
          })
        : Promise.resolve([]),
    ]);

  const orgIds = Array.from(
    new Set(
      (memberships as any[])
        .map((m) => m.organization?.id)
        .filter((id): id is number => typeof id === "number"),
    ),
  );

  const orgApps = orgIds.length
    ? await OrganizationAppModel.find({
        where: { organization: { in: orgIds } },
        cache: useCache,
      })
    : [];

  const appsByOrg = new Map<number, string[]>();
  for (const row of orgApps as any[]) {
    const rowOrgId =
      typeof row.organization === "object" && row.organization !== null
        ? Number(row.organization.id)
        : Number(row.organization);
    const list = appsByOrg.get(rowOrgId) ?? [];
    list.push(row.app);
    appsByOrg.set(rowOrgId, list);
  }

  const orgMap = new Map<number, WorkspaceOrg>();
  for (const m of memberships as any[]) {
    const org = m.organization;
    if (!org || orgMap.has(org.id)) continue;
    const ownerId =
      typeof org.owner === "object" && org.owner !== null
        ? Number(org.owner.id)
        : Number(org.owner ?? 0);
    const isOwner = ownerId === userId;
    orgMap.set(org.id, {
      id: org.id,
      name: org.name,
      slug: org.slug,
      businessType: org.businessType,
      logo: typeof org.logo === "string" ? org.logo : null,
      email: org.email ?? null,
      phone: org.phone ?? null,
      address: org.address ?? null,
      currency: org.currency ?? "USD",
      timezone: org.timezone ?? "UTC",
      owner: ownerId,
      isOwner,
      branchId: m.branch?.id ?? 0,
      branchName: m.branch?.name ?? "Main Branch",
      branchCode: m.branch?.code ?? "MAIN",
      permissions: isOwner ? ["*"] : (m.permissions ?? []),
      installedApps: appsByOrg.get(org.id) ?? [],
    });
  }

  const orgList = Array.from(orgMap.values());
  const currentActiveId = workspaceStore.getMeta("activeOrgId");
  const preferredOrg =
    orgList.find((o) => o.id === latestSession?.activeOrganization) ??
    orgList.find((o) => o.id === currentActiveId) ??
    orgList[0] ??
    null;

  workspaceStore.delete({ where: { id: { gte: 0 } }, notify: false });
  if (orgList.length) {
    workspaceStore.createMany({ data: orgList, notify: false });
  }

  workspaceStore.setMeta("activeOrgId", preferredOrg?.id ?? null, false);
  workspaceStore.setMeta(
    "activeBranchId",
    latestSession?.activeBranch ?? preferredOrg?.branchId ?? null,
    false,
  );
  workspaceStore.setMeta(
    "wallet",
    walletRow
      ? {
          balance: Number(walletRow.balance ?? 0),
          currency: walletRow.currency ?? "USD",
          status: walletRow.status ?? "active",
          lowBalanceThreshold: Number(walletRow.lowBalanceThreshold ?? 2),
        }
      : null,
    false,
  );
  workspaceStore.setMeta("unreadNotifications", unreadCount, false);
  workspaceStore.setMeta("loaded", true, true);

  return orgList;
}

export async function switchWorkspaceOrganization(
  userId: number,
  organizationId: number,
  branchId?: number,
) {
  const target = (workspaceStore.rows as WorkspaceOrg[]).find(
    (o) => o.id === organizationId,
  );
  if (!target) throw new Error("You are not a member of this organization");

  const nextBranchId = branchId ?? target.branchId;
  workspaceStore.setMeta("activeOrgId", organizationId, false);
  workspaceStore.setMeta("activeBranchId", nextBranchId, true);

  const activeSession = await UserSessionModel.findOne({
    where: { user: userId, revokedAt: null },
    order: { id: "desc" },
  });
  if (activeSession) {
    await UserSessionModel.update({
      where: { id: activeSession.id },
      data: {
        activeOrganization: organizationId,
        activeBranch: nextBranchId,
      },
    });
  }
}

export async function createWorkspaceOrganization(
  userId: number,
  input: {
    name: string;
    businessType: string;
    currency?: string;
    timezone?: string;
    branchName?: string;
    apps?: string[];
  },
) {
  const cleanName = input.name.trim();
  if (!cleanName) throw new Error("Organization name is required");
  if (!isValidBusinessType(input.businessType)) {
    throw new Error("Please select a valid business type");
  }

  const selectedApps = Array.from(
    new Set(
      input.apps?.length
        ? input.apps
        : [...getDefaultAppIdsForBusinessType(input.businessType)],
    ),
  );

  const baseSlug = slugify(cleanName);
  const existingSlug = await OrganizationModel.findOne({
    where: { slug: baseSlug },
  });
  const uniqueSlug = existingSlug
    ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
    : baseSlug;

  const [org] = await OrganizationModel.create({
    data: {
      name: cleanName,
      slug: uniqueSlug,
      businessType: input.businessType,
      currency: input.currency || "USD",
      timezone: input.timezone || "UTC",
      owner: userId,
      status: "active",
    },
  });

  const [branch] = await BranchModel.create({
    data: {
      organization: org!.id,
      name: input.branchName?.trim() || "Main Branch",
      code: "MAIN",
      timezone: input.timezone || "UTC",
      isMain: true,
      status: "active",
    },
  });

  await UserOrganizationModel.create({
    data: {
      user: userId,
      organization: org!.id,
      branch: branch!.id,
      permissions: ["*"],
      isDefault: workspaceStore.rows.length === 0,
      status: "active",
    },
  });

  for (const appId of selectedApps) {
    await OrganizationAppModel.create({
      data: {
        organization: org!.id,
        app: appId,
        installedBy: userId,
      },
    });
  }

  const activeSession = await UserSessionModel.findOne({
    where: { user: userId, revokedAt: null },
    order: { id: "desc" },
  });
  if (activeSession) {
    await UserSessionModel.update({
      where: { id: activeSession.id },
      data: {
        activeOrganization: org!.id,
        activeBranch: branch!.id,
      },
    });
  }

  await loadWorkspace(userId, "user", false);
  workspaceStore.setMeta("activeOrgId", org!.id, false);
  workspaceStore.setMeta("activeBranchId", branch!.id, true);

  return { organizationId: org!.id, branchId: branch!.id };
}

export async function updateWorkspaceOrganization(
  userId: number,
  input: {
    organizationId: number;
    name: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    currency: string;
    timezone: string;
    apps?: string[];
  },
) {
  await OrganizationModel.update({
    where: { id: input.organizationId },
    data: {
      name: input.name.trim(),
      email: input.email?.trim() || null,
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      currency: input.currency,
      timezone: input.timezone,
    },
  });

  if (input.apps) {
    const existingRows = await OrganizationAppModel.find({
      where: { organization: input.organizationId },
    });
    const existingSet = new Set(existingRows.map((r) => r.app));
    const nextSet = new Set(input.apps);

    for (const row of existingRows) {
      if (!nextSet.has(row.app)) {
        await OrganizationAppModel.delete({ where: { id: row.id } });
      }
    }
    for (const appId of nextSet) {
      if (!existingSet.has(appId)) {
        await OrganizationAppModel.create({
          data: {
            organization: input.organizationId,
            app: appId,
            installedBy: userId,
          },
        });
      }
    }
  }

  await loadWorkspace(userId, "user", false);
}

export async function leaveWorkspaceOrganization(
  userId: number,
  organizationId: number,
) {
  await UserOrganizationModel.delete({
    where: { user: userId, organization: organizationId },
  });

  const remaining = (workspaceStore.rows as WorkspaceOrg[]).filter(
    (o) => o.id !== organizationId,
  );
  const fallbackOrg = remaining[0] ?? null;

  const activeSession = await UserSessionModel.findOne({
    where: { user: userId, revokedAt: null },
    order: { id: "desc" },
  });
  if (activeSession && activeSession.activeOrganization === organizationId) {
    await UserSessionModel.update({
      where: { id: activeSession.id },
      data: {
        activeOrganization: fallbackOrg?.id ?? null,
        activeBranch: fallbackOrg?.branchId ?? null,
      },
    });
  }

  await loadWorkspace(userId, "user", false);
}

export async function markWorkspaceNotificationsRead(
  userId: number,
  notificationId?: number,
) {
  await NotificationModel.update({
    where: notificationId
      ? { id: notificationId, user: userId, readAt: null }
      : { user: userId, readAt: null },
    data: { readAt: new Date() },
  });

  const unreadCount = await NotificationModel.count(
    { user: userId, readAt: null },
    { cache: false },
  );
  workspaceStore.setMeta("unreadNotifications", unreadCount, true);
}
