import { useState } from "react";
import { Check, ChevronsUpDown, GitBranch, Plus } from "lucide-react";
import { navigate } from "xanix";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  orgBranchHref,
  recordActiveBranchInSession,
  type WorkspaceBranch,
} from "@/lib/workspace";

type BranchSwitcherProps = {
  userId: number;
  orgId: number;
  orgSlug: string;
  activeBranch: WorkspaceBranch;
  branches: WorkspaceBranch[];
  isOwner: boolean;
  onCreateBranch: () => void;
};

export function BranchSwitcher({
  userId,
  orgId,
  orgSlug,
  activeBranch,
  branches,
  isOwner,
  onCreateBranch,
}: BranchSwitcherProps) {
  const [switchingId, setSwitchingId] = useState<number | null>(null);

  const handleSelectBranch = async (branch: WorkspaceBranch) => {
    if (branch.id === activeBranch.id) return;
    setSwitchingId(branch.id);
    try {
      await recordActiveBranchInSession(userId, orgId, branch.id);
      navigate(orgBranchHref(orgSlug, branch.code));
    } finally {
      setSwitchingId(null);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2 text-sm font-medium"
          />
        }
      >
        <GitBranch className="size-3.5 text-muted-foreground" />
        <span className="max-w-[160px] truncate">{activeBranch.name}</span>
        <ChevronsUpDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" sideOffset={8} className="w-64 shadow-none">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            <span>Branches</span>
            <Badge variant="secondary" className="text-[10px]">
              {branches.length}
            </Badge>
          </DropdownMenuLabel>

          {branches.map((branch) => {
            const isSelected = branch.id === activeBranch.id;
            return (
              <DropdownMenuItem
                key={branch.id}
                disabled={switchingId === branch.id}
                onClick={() => handleSelectBranch(branch)}
                className="flex cursor-pointer items-center justify-between gap-2 py-2"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-xs font-medium">
                    {branch.name}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {branch.code}
                    {branch.isMain ? " · Main" : ""}
                  </span>
                </div>
                {isSelected && <Check className="size-4 shrink-0 text-primary" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>

        {isOwner && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onCreateBranch}
              className="cursor-pointer gap-2 text-xs font-medium"
            >
              <Plus className="size-4" />
              Create Branch
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
