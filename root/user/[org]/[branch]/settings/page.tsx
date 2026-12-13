import { Auth } from "@/auth/session";
import { MemberOrgInfo } from "@/components/settings/MemberOrgInfo";
import { OwnerSettings } from "@/components/settings/OwnerSettings";
import { useUserBranchWorkspace } from "@/lib/workspace";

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
