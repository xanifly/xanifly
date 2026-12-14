import { createContext, useContext } from "react";

export type WorkspaceBranch = {
  id: number;
  name: string;
  bid: string;
  isMain: boolean;
  address: string | null;
  phone: string | null;
  timezone: string;
};

export type WorkspaceOrg = {
  id: number;
  name: string;
  oid: string;
  businessType: string;
  logo: string | null;
  brandColor: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  country: string | null;
  currency: string;
  timezone: string;
  owner: number;
  isOwner: boolean;
  branchId: number;
  branchName: string;
  branchBid: string;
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
  branchBid: string;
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
  isLoading: boolean;
  reloadWorkspace: () => void | Promise<unknown>;
};

export const UserBranchWorkspaceContext =
  createContext<UserBranchWorkspaceContextValue | null>(null);

export function useUserBranchWorkspace(): UserBranchWorkspaceContextValue | null {
  return useContext(UserBranchWorkspaceContext);
}

export function useWorkspace(): UserBranchWorkspaceContextValue | null {
  return useContext(UserBranchWorkspaceContext);
}

export function useOrg(): WorkspaceOrg | null {
  return useContext(UserBranchWorkspaceContext)?.org ?? null;
}

export function useBranch(): WorkspaceBranch | null {
  return useContext(UserBranchWorkspaceContext)?.branch ?? null;
}

export function useBranches(): WorkspaceBranch[] {
  return useContext(UserBranchWorkspaceContext)?.branches ?? [];
}

export function useWallet(): WorkspaceWallet | null {
  return useContext(UserBranchWorkspaceContext)?.wallet ?? null;
}
