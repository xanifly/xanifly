# React Hooks

Shared client hooks for authentication, active workspace state, and permissions.

**Import:**
- `import { useAuth, useAuthUser, useWorkspace, useUserBranchWorkspace, usePermissions } from "xanos";`
- Same exports available from `xanos/hooks`.

## Auth Hooks (`useAuth.ts`)

### `useAuthUser()`
Returns `AuthUser | null` (`Auth.data()`).

### `useAuth()`
Returns:
```ts
{
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean; // user?.type === "admin"
}
```

## Workspace Hooks (`useWorkspace`)

Backed by `react-rock` (`workspaceStore`) and synced with active workspace permissions.

### `useWorkspace()`
Returns `{ data, isLoading, error, setWorkspace, reloadWorkspace, ... }`.

### `useUserBranchWorkspace()`
Convenience wrapper returning `null` until loaded, or:
```ts
{
  org: WorkspaceOrg;        // id, oid, name, owner, isOwner, currency, installedApps, permissions, businessType, ...
  branch: WorkspaceBranch;  // id, bid, name, isMain, ...
  branches: WorkspaceBranch[];
  wallet: WorkspaceWallet | null;
  profileId: number | null;
  preferences: Record<string, any> | null;
  isLoading: boolean;
  setWorkspace: Dispatch<SetStateAction<BranchWorkspaceData | null>>;
  reloadWorkspace: () => Promise<...>;
}
```

## Permission Hook (`usePermissions`)

Returns a memoized `PermissionChecker` scoped to the active user (admin, org owner, org member with `installedApps`, or empty checker if signed out).

```ts
const perms = usePermissions();
if (perms.has("orders:create")) {
  // ...
}
```
