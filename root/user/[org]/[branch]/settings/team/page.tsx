import { Users } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default function OrganizationTeamSettingsPage() {
  return (
    <Empty className="bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Users />
        </EmptyMedia>
        <EmptyTitle>Team &amp; Invitations</EmptyTitle>
        <EmptyDescription>
          Invite teammates by email or phone and assign branch-level permissions
          here.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
