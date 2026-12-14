import { GitBranch } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export default function OrganizationBranchesSettingsPage() {
  return (
    <Empty className="bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <GitBranch />
        </EmptyMedia>
        <EmptyTitle>Branch Management</EmptyTitle>
        <EmptyDescription>
          Manage organization branches, default locations, and branch status
          here.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
