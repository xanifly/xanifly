import { Auth } from "@/auth/session";
import { useUserBranchWorkspace } from "@/hooks";
import { MemberOrgInfo } from "@/partials/user/settings/MemberOrgInfo";
import { OwnerSettings } from "@/partials/user/settings/OwnerSettings";

export default function BranchSettingsPage() {
  const user = Auth.data()!;
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  const { org, reloadWorkspace } = workspace;

  return org.isOwner ? (
    <OwnerSettings
      userId={user.id}
      org={org}
      onSaved={async () => {
        await reloadWorkspace();
      }}
    />
  ) : (
    <MemberOrgInfo userId={user.id} org={org} />
  );
}
