import { useStore } from "react-rock";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Auth } from "@/auth/session";
import {
  getActiveWorkspaceOrg,
  workspaceStore,
} from "@/stores/workspaceStore";
import { MemberOrgInfo } from "../../include/settings/MemberOrgInfo";
import { OwnerSettings } from "../../include/settings/OwnerSettings";

export default function UserSettingsPage() {
  useStore(workspaceStore);
  const user = Auth.data();
  if (!user) return null;

  const activeOrg = getActiveWorkspaceOrg();
  if (!activeOrg) {
    return (
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">No Active Organization</CardTitle>
          <CardDescription>
            Create or join an organization from the organization menu in the dock.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return activeOrg.isOwner ? (
    <OwnerSettings userId={user.id} org={activeOrg} />
  ) : (
    <MemberOrgInfo userId={user.id} org={activeOrg} />
  );
}
