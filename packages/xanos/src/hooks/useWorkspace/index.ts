"use client";

import { useCallback, useEffect, type Dispatch, type SetStateAction } from "react";
import createStore, { useStore } from "react-rock";
import { pathname } from "xanix";
import { xv } from "xanv";
import { Auth } from "@/auth/session";
import { setActiveWorkspacePermissions } from "@/lib/permissions";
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
  UserBranchWorkspaceValue,
  UseWorkspaceResult,
  WorkspaceBranch,
  WorkspaceOrg,
  WorkspaceWallet,
} from "./types";

export * from "./types";

export const workspaceStore = createStore(
  {},
  {
    org: xv.any<WorkspaceOrg | null>().default(null),
    branch: xv.any<WorkspaceBranch | null>().default(null),
    branches: xv.any<WorkspaceBranch[]>().default([]),
    wallet: xv.any<WorkspaceWallet | null>().default(null),
    profileId: xv.any<number | null>().default(null),
    preferences: xv.any<Record<string, any> | null>().default(null),
    isLoading: xv.boolean().default(true),
    error: xv.any<Error | null>().default(null),
    workspaceKey: xv.string().default(""),
  },
);

const WORKSPACE_CACHE_PREFIX = "xanos_ws:";
let activeTargetKey = "";
let inFlightKey: string | null = null;
let inFlightPromise: Promise<BranchWorkspaceData | null> | null = null;

function readSessionWorkspace(key: string): BranchWorkspaceData | null {
  if (typeof window === "undefined" || !key) return null;
  try {
    const raw = window.sessionStorage.getItem(`${WORKSPACE_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BranchWorkspaceData | null;
    return parsed?.org?.id && parsed?.branch?.id ? parsed : null;
  } catch {
    return null;
  }
}

function writeSessionWorkspace(key: string, data: BranchWorkspaceData | null) {
  if (typeof window === "undefined" || !key) return;
  try {
    if (!data) {
      window.sessionStorage.removeItem(`${WORKSPACE_CACHE_PREFIX}${key}`);
    } else {
      window.sessionStorage.setItem(
        `${WORKSPACE_CACHE_PREFIX}${key}`,
        JSON.stringify(data),
      );
    }
  } catch {}
}

function syncPermissions(data: BranchWorkspaceData | null) {
  if (typeof window === "undefined") return;
  if (!data) {
    setActiveWorkspacePermissions(null);
    return;
  }
  setActiveWorkspacePermissions({
    organizationId: data.org.id,
    permissions: data.org.permissions,
    isOwner: data.org.isOwner,
    installedApps: data.org.installedApps,
  });
}

function getCurrentWorkspaceData(): BranchWorkspaceData | null {
  const org = workspaceStore.getMeta("org") ?? null;
  const branch = workspaceStore.getMeta("branch") ?? null;
  if (!org || !branch) return null;
  return {
    org,
    branch,
    branches: workspaceStore.getMeta("branches") ?? [],
    wallet: workspaceStore.getMeta("wallet") ?? null,
    profileId: workspaceStore.getMeta("profileId") ?? null,
    preferences: workspaceStore.getMeta("preferences") ?? null,
  };
}

function writeWorkspaceToStore(
  data: BranchWorkspaceData | null,
  options?: { workspaceKey?: string; isLoading?: boolean; error?: Error | null },
) {
  workspaceStore.setMeta("org", data?.org ?? null, false);
  workspaceStore.setMeta("branch", data?.branch ?? null, false);
  workspaceStore.setMeta("branches", data?.branches ?? [], false);
  workspaceStore.setMeta("wallet", data?.wallet ?? null, false);
  workspaceStore.setMeta("profileId", data?.profileId ?? null, false);
  workspaceStore.setMeta("preferences", data?.preferences ?? null, false);
  if (options?.workspaceKey !== undefined) {
    workspaceStore.setMeta("workspaceKey", options.workspaceKey, false);
  }
  if (options?.error !== undefined) {
    workspaceStore.setMeta("error", options.error, false);
  }
  workspaceStore.setMeta(
    "isLoading",
    options?.isLoading ?? workspaceStore.getMeta("isLoading") ?? false,
  );
  syncPermissions(data);
}

async function fetchBranchWorkspace(
  userId: number,
  orgOid: string,
  branchBid: string,
): Promise<BranchWorkspaceData | null> {
  const orgRow = await OrganizationModel.findOne({
    where: { oid: orgOid, status: "active" },
    cache: true,
  });
  if (!orgRow) return null;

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
  if (!membershipList.length) return null;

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
  if (!branches.length) return null;

  const cleanBid = branchBid.trim();
  const matchedBranch = branches.find((b) => b.bid === cleanBid);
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

  return {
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
}

async function loadWorkspace(
  userId: number | null,
  orgOid: string | null,
  branchBid: string | null,
  force = false,
): Promise<BranchWorkspaceData | null> {
  const key = userId && orgOid && branchBid ? `${userId}:${orgOid}:${branchBid}` : "";
  activeTargetKey = key;

  if (!key || !userId || !orgOid || !branchBid) {
    if (
      workspaceStore.getMeta("workspaceKey") !== "" ||
      workspaceStore.getMeta("isLoading") ||
      workspaceStore.getMeta("org") !== null
    ) {
      writeWorkspaceToStore(null, {
        workspaceKey: "",
        isLoading: false,
        error: null,
      });
    }
    return null;
  }

  const loadedKey = workspaceStore.getMeta("workspaceKey") ?? "";
  if (!force && loadedKey === key && !workspaceStore.getMeta("isLoading")) {
    return getCurrentWorkspaceData();
  }

  if (!force && inFlightKey === key && inFlightPromise) {
    return inFlightPromise;
  }

  // Instant reload hydration from sessionStorage while revalidating in the background.
  const cached = !force ? readSessionWorkspace(key) : null;
  if (cached && loadedKey !== key) {
    writeWorkspaceToStore(cached, {
      workspaceKey: key,
      isLoading: false,
      error: null,
    });
  } else if (
    !cached &&
    (!workspaceStore.getMeta("isLoading") ||
      workspaceStore.getMeta("error") !== null)
  ) {
    workspaceStore.setMeta("error", null, false);
    workspaceStore.setMeta("isLoading", true);
  }

  const promise = (async () => {
    try {
      let result: BranchWorkspaceData | null = null;
      if (typeof window !== "undefined") {
        const res = await fetch(
          `/api/workspace?oid=${encodeURIComponent(orgOid)}&bid=${encodeURIComponent(branchBid)}`,
          { credentials: "same-origin" },
        );
        if (res.ok) {
          result = (await res.json()) as BranchWorkspaceData;
        } else if (res.status === 401 || res.status === 403 || res.status === 404) {
          result = null;
        } else {
          result = await fetchBranchWorkspace(userId, orgOid, branchBid);
        }
      } else {
        result = await fetchBranchWorkspace(userId, orgOid, branchBid);
      }
      if (activeTargetKey !== key) {
        return result;
      }
      writeSessionWorkspace(key, result);
      writeWorkspaceToStore(result, {
        workspaceKey: key,
        isLoading: false,
        error: null,
      });
      return result;
    } catch (err) {
      if (cached && activeTargetKey === key) {
        return cached;
      }
      const error = err instanceof Error ? err : new Error("Failed to load workspace");
      if (activeTargetKey === key) {
        workspaceStore.setMeta("error", error, false);
        workspaceStore.setMeta("isLoading", false);
      }
      return null;
    } finally {
      if (inFlightKey === key) {
        inFlightKey = null;
        inFlightPromise = null;
      }
    }
  })();

  inFlightKey = key;
  inFlightPromise = promise;
  return promise;
}

export function setWorkspaceState(
  updater: SetStateAction<BranchWorkspaceData | null>,
) {
  const prev = getCurrentWorkspaceData();
  const next = typeof updater === "function" ? updater(prev) : updater;
  writeWorkspaceToStore(next);
  const key = workspaceStore.getMeta("workspaceKey") ?? "";
  if (key) writeSessionWorkspace(key, next);
}

export function useWorkspace(): UseWorkspaceResult {
  const store = useStore(workspaceStore);
  const user = Auth.data();
  const currentPath = pathname();
  const segments = currentPath.segments;
  const orgOid = segments[0] ?? null;
  const branchBid = segments[1] ?? null;
  const isReservedRoot =
    orgOid === "create-org" || orgOid === "account" || orgOid === "api";
  const inBranch = Boolean(!isReservedRoot && orgOid && branchBid);

  const userId = user?.id ?? null;
  const targetOrgOid = inBranch ? orgOid : null;
  const targetBranchBid = inBranch ? branchBid : null;
  const targetKey =
    userId && targetOrgOid && targetBranchBid
      ? `${userId}:${targetOrgOid}:${targetBranchBid}`
      : "";

  useEffect(() => {
    void loadWorkspace(userId, targetOrgOid, targetBranchBid, false);
  }, [userId, targetOrgOid, targetBranchBid]);

  const setWorkspace = useCallback<Dispatch<SetStateAction<BranchWorkspaceData | null>>>(
    (updater) => {
      setWorkspaceState(updater);
    },
    [],
  );

  const reloadWorkspace = useCallback(() => {
    return loadWorkspace(userId, targetOrgOid, targetBranchBid, true);
  }, [userId, targetOrgOid, targetBranchBid]);

  const rawOrg = store.getMeta("org") ?? null;
  const rawBranch = store.getMeta("branch") ?? null;
  const rawBranches = store.getMeta("branches") ?? [];
  const rawWallet = store.getMeta("wallet") ?? null;
  const rawProfileId = store.getMeta("profileId") ?? null;
  const rawPreferences = store.getMeta("preferences") ?? null;
  const error = store.getMeta("error") ?? null;
  const loadedKey = store.getMeta("workspaceKey") ?? "";
  const hasMatchingOrg = Boolean(
    targetOrgOid && rawOrg && rawBranch && rawOrg.oid === targetOrgOid,
  );

  const org = hasMatchingOrg ? rawOrg : null;
  const branch = hasMatchingOrg ? rawBranch : null;
  const branches = hasMatchingOrg ? rawBranches : [];
  const wallet = hasMatchingOrg ? rawWallet : null;
  const profileId = hasMatchingOrg ? rawProfileId : null;
  const preferences = hasMatchingOrg ? rawPreferences : null;

  const isLoading =
    Boolean(targetKey) &&
    (Boolean(store.getMeta("isLoading")) || loadedKey !== targetKey);

  const data: BranchWorkspaceData | null =
    org && branch
      ? { org, branch, branches, wallet, profileId, preferences }
      : null;

  return {
    data,
    org,
    branch,
    branches,
    wallet,
    isLoading,
    error,
    setWorkspace,
    reloadWorkspace,
  };
}

export function useUserBranchWorkspace(): UserBranchWorkspaceValue | null {
  const { data, isLoading, setWorkspace, reloadWorkspace } = useWorkspace();
  if (!data) return null;
  return {
    ...data,
    isLoading,
    setWorkspace,
    reloadWorkspace,
  };
}
