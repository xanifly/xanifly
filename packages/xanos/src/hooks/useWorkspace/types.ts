import type { Dispatch, SetStateAction } from "react";

export type WorkspaceBranch = {
  id: number;
  name: string;
  bid: string;
  isMain: boolean;
  address: string | null;
  state: string | null;
  phone: string | null;
  timezone: string;
  permissions?: string[];
};

export type WorkspaceOrg = {
  id: number;
  name: string;
  tagline?: string | null;
  oid: string;
  businessType: string;
  logo: string | null;
  brandColor: string;
  email: string | null;
  phone: string | null;
  website?: string | null;
  address: string | null;
  city?: string | null;
  postalCode?: string | null;
  country: string | null;
  currency: string;
  timezone: string;
  dateFormat?: string;
  taxId?: string | null;
  taxRate?: number;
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
  profileId?: number | null;
  preferences?: Record<string, any> | null;
};

export type UseWorkspaceResult = {
  data: BranchWorkspaceData | null;
  org: WorkspaceOrg | null;
  branch: WorkspaceBranch | null;
  branches: WorkspaceBranch[];
  wallet: WorkspaceWallet | null;
  isLoading: boolean;
  error: Error | null;
  setWorkspace: Dispatch<SetStateAction<BranchWorkspaceData | null>>;
  reloadWorkspace: () => Promise<BranchWorkspaceData | null>;
};

export type UserBranchWorkspaceValue = BranchWorkspaceData & {
  isLoading: boolean;
  setWorkspace: Dispatch<SetStateAction<BranchWorkspaceData | null>>;
  reloadWorkspace: () => Promise<BranchWorkspaceData | null>;
};
