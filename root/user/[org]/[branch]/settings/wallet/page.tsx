import { Wallet } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useUserBranchWorkspace } from "@/lib/workspace";

export default function OrganizationWalletSettingsPage() {
  const workspace = useUserBranchWorkspace();
  const wallet = workspace?.wallet;

  return (
    <Empty className="bg-card">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Wallet />
        </EmptyMedia>
        <EmptyTitle>
          Prepaid Wallet{" "}
          {wallet ? `(${wallet.currency} ${wallet.balance.toFixed(2)})` : ""}
        </EmptyTitle>
        <EmptyDescription>
          View wallet transactions and metered DB/AI usage billing logs here.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
