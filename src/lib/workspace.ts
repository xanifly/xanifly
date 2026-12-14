import { createContext, useContext } from "react";
import { xv } from "xanv";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationInvitationModel,
  OrganizationModel,
  UserOrganizationModel,
  UserSessionModel,
  WalletModel,
} from "../../xansql/main";
import {
  getDefaultAppIdsForBusinessType,
  isValidBusinessType,
} from "@/config/businessApps";

export type WorkspaceBranch = {
  id: number;
  name: string;
  code: string;
  isMain: boolean;
  address: string | null;
  phone: string | null;
  timezone: string;
};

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
  branchCount: number;
  permissions: string[];
  installedApps: string[];
};

export type WorkspaceWallet = {
  balance: number;
  currency: string;
  status: "active" | "low" | "empty";
  lowBalanceThreshold: number;
};

export type WorkspacePendingInvitation = {
  id: number;
  organizationId: number;
  organizationName: string;
  organizationLogo: string | null;
  branchId: number;
  branchName: string;
  branchCode: string;
  invitedByName: string | null;
  permissions: string[];
  expiresAt: string;
};

export type BranchWorkspaceData = {
  org: WorkspaceOrg;
  branch: WorkspaceBranch;
  branches: WorkspaceBranch[];
  wallet: WorkspaceWallet | null;
};

export type UserBranchWorkspaceContextValue = BranchWorkspaceData & {
  reloadWorkspace: () => void | Promise<unknown>;
};

export const UserBranchWorkspaceContext =
  createContext<UserBranchWorkspaceContextValue | null>(null);

export function useUserBranchWorkspace() {
  return useContext(UserBranchWorkspaceContext);
}

export const createOrganizationSchema = xv.object({
  name: xv.string().min(1),
  branchName: xv.string().min(1),
  businessType: xv.string().min(1),
  currency: xv.string().min(1),
});

export const createBranchSchema = xv.object({
  name: xv.string().min(1),
  code: xv.string().min(1).max(40),
  address: xv.string().optional(),
  phone: xv.string().optional(),
});

export const updateOrganizationSchema = xv.object({
  name: xv.string().min(1),
  email: xv.string().optional(),
  phone: xv.string().optional(),
  address: xv.string().optional(),
  currency: xv.string().min(1),
  timezone: xv.string().min(1),
});

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `org-${Date.now().toString(36)}`;
}

export function normalizeBranchCode(code: string): string {
  const cleaned = code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "BRANCH";
}

export function branchUrlSegment(code: string): string {
  return encodeURIComponent(code.trim().toLowerCase());
}

export function orgBranchHref(orgSlug: string, branchCode: string): string {
  return `/${encodeURIComponent(orgSlug)}/${branchUrlSegment(branchCode)}`;
}

export function extractOwnerId(rawOwner: unknown): number {
  if (typeof rawOwner === "object" && rawOwner !== null && "id" in rawOwner) {
    return Number((rawOwner as { id: unknown }).id ?? 0);
  }
  return Number(rawOwner ?? 0);
}

export async function loadWalletBalance(
  userId: number,
  useCache = true,
): Promise<WorkspaceWallet | null> {
  const walletRow = await WalletModel.findOne({
    where: { user: userId },
    cache: useCache,
  });
  if (!walletRow) return null;
  return {
    balance: Number(walletRow.balance ?? 0),
    currency: walletRow.currency ?? "USD",
    status: walletRow.status ?? "active",
    lowBalanceThreshold: Number(walletRow.lowBalanceThreshold ?? 2),
  };
}

export async function recordActiveBranchInSession(
  userId: number,
  organizationId: number,
  branchId: number,
) {
  const activeSession = await UserSessionModel.findOne({
    where: { user: userId, revokedAt: null },
    order: { id: "desc" },
  });
  if (activeSession) {
    await UserSessionModel.update({
      where: { id: activeSession.id },
      data: {
        activeOrganization: organizationId,
        activeBranch: branchId,
      },
    });
  }
}

export async function loadBranchWorkspace(
  userId: number,
  orgSlug: string,
  branchCode?: string,
  useCache = true,
): Promise<BranchWorkspaceData | null> {
  const orgRow = await OrganizationModel.findOne({
    where: { slug: orgSlug, status: "active" },
    cache: useCache,
  });
  if (!orgRow) return null;

  const [membership, branchRows, orgApps, wallet] = await Promise.all([
    UserOrganizationModel.findOne({
      where: { user: userId, organization: orgRow.id, status: "active" },
      select: {
        id: true,
        permissions: true,
        branch: { id: true, name: true, code: true },
      },
      cache: useCache,
    }),
    BranchModel.find({
      where: { organization: orgRow.id, status: "active" },
      order: { isMain: "desc", id: "asc" },
      cache: useCache,
    }),
    OrganizationAppModel.find({
      where: { organization: orgRow.id },
      cache: useCache,
    }),
    loadWalletBalance(userId, useCache),
  ]);

  if (!membership) return null;

  const branches: WorkspaceBranch[] = (branchRows as any[]).map((b) => ({
    id: Number(b.id),
    name: String(b.name),
    code: String(b.code),
    isMain: Boolean(b.isMain),
    address: b.address ?? null,
    phone: b.phone ?? null,
    timezone: b.timezone ?? orgRow.timezone ?? "UTC",
  }));

  if (!branches.length) return null;

  const cleanCode = branchCode?.trim().toLowerCase();
  const matchedBranch = cleanCode
    ? branches.find((b) => b.code.toLowerCase() === cleanCode)
    : undefined;

  const memberBranchId =
    typeof (membership as any).branch === "object" &&
    (membership as any).branch !== null
      ? Number((membership as any).branch.id)
      : Number((membership as any).branch ?? 0);

  const branch =
    matchedBranch ??
    branches.find((b) => b.id === memberBranchId) ??
    branches.find((b) => b.isMain) ??
    branches[0]!;

  if (cleanCode && !matchedBranch) {
    return {
      org: {
        id: orgRow.id,
        name: orgRow.name,
        slug: orgRow.slug,
        businessType: orgRow.businessType,
        logo: typeof orgRow.logo === "string" ? orgRow.logo : null,
        email: orgRow.email ?? null,
        phone: orgRow.phone ?? null,
        address: orgRow.address ?? null,
        currency: orgRow.currency ?? "USD",
        timezone: orgRow.timezone ?? "UTC",
        owner: extractOwnerId(orgRow.owner),
        isOwner: extractOwnerId(orgRow.owner) === userId,
        branchId: branch.id,
        branchName: branch.name,
        branchCode: branch.code,
        branchCount: branches.length,
        permissions:
          extractOwnerId(orgRow.owner) === userId
            ? ["*"]
            : ((membership as any).permissions ?? []),
        installedApps: (orgApps as any[]).map((a) => String(a.app)),
      },
      branch,
      branches,
      wallet,
    };
  }

  const ownerId = extractOwnerId(orgRow.owner);
  const isOwner = ownerId === userId;

  return {
    org: {
      id: orgRow.id,
      name: orgRow.name,
      slug: orgRow.slug,
      businessType: orgRow.businessType,
      logo: typeof orgRow.logo === "string" ? orgRow.logo : null,
      email: orgRow.email ?? null,
      phone: orgRow.phone ?? null,
      address: orgRow.address ?? null,
      currency: orgRow.currency ?? "USD",
      timezone: orgRow.timezone ?? "UTC",
      owner: ownerId,
      isOwner,
      branchId: branch.id,
      branchName: branch.name,
      branchCode: branch.code,
      branchCount: branches.length,
      permissions: isOwner ? ["*"] : ((membership as any).permissions ?? []),
      installedApps: (orgApps as any[]).map((a) => String(a.app)),
    },
    branch,
    branches,
    wallet,
  };
}

export async function createOrganization(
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
  const parsed = createOrganizationSchema.parse({
    name: input.name.trim(),
    branchName: (input.branchName || "Main Branch").trim(),
    businessType: input.businessType.trim(),
    currency: (input.currency || "USD").trim(),
  })!;

  if (!isValidBusinessType(parsed.businessType)) {
    throw new Error("Please select a valid business type");
  }

  const selectedApps = Array.from(
    new Set(
      input.apps?.length
        ? input.apps
        : [...getDefaultAppIdsForBusinessType(parsed.businessType)],
    ),
  );

  const baseSlug = slugify(parsed.name);
  const existingSlug = await OrganizationModel.findOne({
    where: { slug: baseSlug },
  });
  const uniqueSlug = existingSlug
    ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
    : baseSlug;

  const existingMembershipCount = await UserOrganizationModel.count({
    user: userId,
    status: "active",
  });

  const [org] = await OrganizationModel.create({
    data: {
      name: parsed.name,
      slug: uniqueSlug,
      businessType: parsed.businessType,
      currency: parsed.currency,
      timezone: input.timezone || "UTC",
      owner: userId,
      status: "active",
    },
  });

  const [branch] = await BranchModel.create({
    data: {
      organization: org!.id,
      name: parsed.branchName,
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
      isDefault: existingMembershipCount === 0,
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

  await recordActiveBranchInSession(userId, org!.id, branch!.id);

  return {
    organizationId: org!.id,
    orgSlug: org!.slug,
    branchId: branch!.id,
    branchCode: branch!.code,
  };
}

export async function createOrganizationBranch(
  userId: number,
  organizationId: number,
  input: {
    name: string;
    code: string;
    address?: string;
    phone?: string;
    timezone?: string;
  },
) {
  const parsed = createBranchSchema.parse({
    name: input.name.trim(),
    code: normalizeBranchCode(input.code),
    address: input.address?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
  })!;

  const orgRow = await OrganizationModel.findOne({
    where: { id: organizationId },
  });
  if (!orgRow || extractOwnerId(orgRow.owner) !== userId) {
    throw new Error("Only the organization owner can create branches");
  }

  const existing = await BranchModel.findOne({
    where: { organization: organizationId, code: parsed.code },
  });
  if (existing) {
    throw new Error(`Branch code "${parsed.code}" already exists`);
  }

  const [branch] = await BranchModel.create({
    data: {
      organization: organizationId,
      name: parsed.name,
      code: parsed.code,
      address: parsed.address ?? null,
      phone: parsed.phone ?? null,
      timezone: input.timezone || orgRow.timezone || "UTC",
      isMain: false,
      status: "active",
    },
  });

  return {
    branchId: branch!.id,
    branchCode: branch!.code,
    branchName: branch!.name,
  };
}

export async function updateOrganization(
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
  const parsed = updateOrganizationSchema.parse({
    name: input.name.trim(),
    email: input.email?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    address: input.address?.trim() || undefined,
    currency: input.currency.trim(),
    timezone: input.timezone.trim(),
  })!;

  await OrganizationModel.update({
    where: { id: input.organizationId },
    data: {
      name: parsed.name,
      email: parsed.email ?? null,
      phone: parsed.phone ?? null,
      address: parsed.address ?? null,
      currency: parsed.currency,
      timezone: parsed.timezone,
    },
  });

  if (input.apps) {
    await updateOrganizationApps(userId, input.organizationId, input.apps);
  }
}

export async function updateOrganizationApps(
  userId: number,
  organizationId: number,
  apps: string[],
) {
  const existingRows = await OrganizationAppModel.find({
    where: { organization: organizationId },
  });
  const existingSet = new Set(existingRows.map((r) => r.app));
  const nextSet = new Set(apps);

  for (const row of existingRows) {
    if (!nextSet.has(row.app)) {
      await OrganizationAppModel.delete({ where: { id: row.id } });
    }
  }
  for (const appId of nextSet) {
    if (!existingSet.has(appId)) {
      await OrganizationAppModel.create({
        data: {
          organization: organizationId,
          app: appId,
          installedBy: userId,
        },
      });
    }
  }
}

export async function leaveOrganization(
  userId: number,
  organizationId: number,
) {
  await UserOrganizationModel.delete({
    where: { user: userId, organization: organizationId },
  });

  const activeSession = await UserSessionModel.findOne({
    where: { user: userId, revokedAt: null },
    order: { id: "desc" },
  });
  if (activeSession && activeSession.activeOrganization === organizationId) {
    await UserSessionModel.update({
      where: { id: activeSession.id },
      data: {
        activeOrganization: null,
        activeBranch: null,
      },
    });
  }
}

export async function acceptOrganizationInvitation(
  userId: number,
  invitationId: number,
) {
  const row = (await OrganizationInvitationModel.findOne({
    where: { id: invitationId, status: "pending" },
    select: {
      id: true,
      permissions: true,
      expiresAt: true,
      organization: { id: true, slug: true },
      branch: { id: true, code: true },
    },
  })) as any;

  if (!row || new Date(row.expiresAt).getTime() < Date.now()) {
    throw new Error("This invitation is invalid or has expired");
  }

  const orgId =
    typeof row.organization === "object" && row.organization !== null
      ? Number(row.organization.id)
      : Number(row.organization);
  const orgSlug =
    typeof row.organization === "object" && row.organization?.slug
      ? String(row.organization.slug)
      : "";
  const branchId =
    typeof row.branch === "object" && row.branch !== null
      ? Number(row.branch.id)
      : Number(row.branch);
  const branchCode =
    typeof row.branch === "object" && row.branch?.code
      ? String(row.branch.code)
      : "MAIN";

  const existing = await UserOrganizationModel.findOne({
    where: { user: userId, organization: orgId },
  });

  if (!existing) {
    const existingCount = await UserOrganizationModel.count({
      user: userId,
      status: "active",
    });
    await UserOrganizationModel.create({
      data: {
        user: userId,
        organization: orgId,
        branch: branchId,
        permissions: Array.isArray(row.permissions) ? row.permissions : [],
        isDefault: existingCount === 0,
        status: "active",
      },
    });
  } else if (existing.status !== "active") {
    await UserOrganizationModel.update({
      where: { id: existing.id },
      data: { status: "active" },
    });
  }

  await OrganizationInvitationModel.update({
    where: { id: invitationId },
    data: { status: "accepted", acceptedAt: new Date() },
  });

  await recordActiveBranchInSession(userId, orgId, branchId);

  return { organizationId: orgId, orgSlug, branchId, branchCode };
}

export async function declineOrganizationInvitation(invitationId: number) {
  await OrganizationInvitationModel.update({
    where: { id: invitationId },
    data: { status: "revoked" },
  });
}
