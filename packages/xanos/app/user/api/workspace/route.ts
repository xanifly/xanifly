import { context } from "xanix";
import { Auth } from "@/auth/session";
import { extractOwnerId, extractRelationId } from "@/lib/utils";
import {
  BranchModel,
  OrganizationAppModel,
  OrganizationModel,
  UserOrganizationModel,
  UserProfileModel,
  WalletModel,
} from "xanos/db";
import type {
  BranchWorkspaceData,
  WorkspaceBranch,
  WorkspaceWallet,
} from "@/hooks/useWorkspace/types";

export async function GET() {
  const user = Auth.data();
  if (!user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ctx = context();
  const orgOid = (ctx.url.searchParams.get("oid") ?? "").trim();
  const branchBid = (ctx.url.searchParams.get("bid") ?? "").trim();
  if (!orgOid || !branchBid) {
    return Response.json(
      { error: "Missing oid or bid query parameters." },
      { status: 400 },
    );
  }

  const userId = Number(user.id);
  const orgRow = await OrganizationModel.findOne({
    where: { oid: orgOid, status: "active" },
    cache: true,
  });
  if (!orgRow) {
    return Response.json({ error: "Organization not found." }, { status: 404 });
  }

  const [memberships, branchRows, orgApps, walletRow, profileRow] =
    await Promise.all([
      UserOrganizationModel.find({
        where: { user: userId, organization: orgRow.id, status: "active" },
        select: {
          id: true,
          permissions: true,
          isDefault: true,
          branch: { id: true, name: true, bid: true },
        },
        order: { isDefault: "desc", id: "asc" },
        cache: true,
      }),
      BranchModel.find({
        where: { organization: orgRow.id, status: "active" },
        order: { isMain: "desc", id: "asc" },
        cache: true,
      }),
      OrganizationAppModel.find({
        where: { organization: orgRow.id },
        cache: true,
      }),
      WalletModel.findOne({
        where: { user: userId },
        cache: true,
      }),
      UserProfileModel.findOne({
        where: { user: userId },
        cache: true,
      }).catch(() => null),
    ]);

  const membershipList = memberships as any[];
  if (!membershipList.length) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const ownerId = extractOwnerId(orgRow.owner);
  const isOwner = ownerId === userId;

  const membershipByBranchId = new Map<number, any>();
  for (const m of membershipList) {
    const branchId = extractRelationId(m.branch);
    if (branchId && !membershipByBranchId.has(branchId)) {
      membershipByBranchId.set(branchId, m);
    }
  }

  const allActiveBranches: WorkspaceBranch[] = (branchRows as any[]).map((b) => {
    const id = Number(b.id);
    const branchMembership = membershipByBranchId.get(id);
    return {
      id,
      name: String(b.name),
      bid: String(b.bid),
      isMain: Boolean(b.isMain),
      address: b.address ?? null,
      state: b.state ?? null,
      phone: b.phone ?? null,
      timezone: b.timezone ?? orgRow.timezone ?? "UTC",
      permissions: isOwner
        ? ["*"]
        : Array.isArray(branchMembership?.permissions)
          ? branchMembership.permissions
          : [],
    };
  });

  const branches = isOwner
    ? allActiveBranches
    : allActiveBranches.filter((b) => membershipByBranchId.has(b.id));
  if (!branches.length) {
    return Response.json({ error: "No accessible branches." }, { status: 403 });
  }

  const matchedBranch = branches.find((b) => b.bid === branchBid);
  const defaultMembership =
    membershipList.find((m) => Boolean(m.isDefault)) ?? membershipList[0];
  const memberBranchId = extractRelationId(defaultMembership?.branch);

  const branch =
    matchedBranch ??
    branches.find((b) => b.id === memberBranchId) ??
    branches.find((b) => b.isMain) ??
    branches[0]!;

  const activeBranchMembership = membershipByBranchId.get(branch.id);
  const permissions = isOwner
    ? ["*"]
    : Array.isArray(activeBranchMembership?.permissions)
      ? activeBranchMembership.permissions
      : [];
  const installedApps = Array.from(
    new Set((orgApps as any[]).map((a) => String(a.app))),
  );

  const wallet: WorkspaceWallet | null = walletRow
    ? {
        balance: Number(walletRow.balance ?? 0),
        currency: walletRow.currency ?? "USD",
        status: walletRow.status ?? "active",
        lowBalanceThreshold: Number(walletRow.lowBalanceThreshold ?? 2),
      }
    : null;

  let parsedPreferences: Record<string, any> | null = null;
  const rawPrefs = (profileRow as any)?.preferences;
  if (typeof rawPrefs === "string" && rawPrefs.trim()) {
    try {
      parsedPreferences = JSON.parse(rawPrefs) as Record<string, any>;
    } catch {
      parsedPreferences = null;
    }
  } else if (rawPrefs && typeof rawPrefs === "object") {
    parsedPreferences = rawPrefs as Record<string, any>;
  }

  const payload: BranchWorkspaceData = {
    org: {
      id: orgRow.id,
      name: orgRow.name,
      tagline: orgRow.tagline ?? null,
      oid: orgRow.oid,
      businessType: orgRow.businessType,
      logo: typeof orgRow.logo === "string" ? orgRow.logo : null,
      brandColor: orgRow.brandColor || "#2563eb",
      email: orgRow.email ?? null,
      phone: orgRow.phone ?? null,
      website: orgRow.website ?? null,
      address: orgRow.address ?? null,
      city: orgRow.city ?? null,
      postalCode: orgRow.postalCode ?? null,
      country: orgRow.country ?? null,
      currency: orgRow.currency ?? "USD",
      timezone: orgRow.timezone ?? "UTC",
      dateFormat: orgRow.dateFormat ?? "DD/MM/YYYY",
      taxId: orgRow.taxId ?? null,
      taxRate: Number(orgRow.taxRate ?? 0),
      owner: ownerId,
      isOwner,
      branchId: branch.id,
      branchName: branch.name,
      branchBid: branch.bid,
      branchCount: branches.length,
      permissions,
      installedApps,
    },
    branch,
    branches,
    wallet,
    profileId: (profileRow as any)?.id ? Number((profileRow as any).id) : null,
    preferences: parsedPreferences,
  };

  return Response.json(payload);
}
