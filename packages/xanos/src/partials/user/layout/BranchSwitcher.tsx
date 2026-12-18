import { useState } from "react";
import { Check, ChevronsUpDown, GitBranch, Loader2, Plus } from "lucide-react";
import { cn } from "cn";
import { navigate, pathname } from "xanix";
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
import { useWorkspace, type WorkspaceBranch } from "@/hooks";
import { resolveWorkspaceSwitchHref } from "@/lib/workspaceSwitch";
import { UserSessionModel } from "xanos/db";

type BranchSwitcherProps = {
  userId: number;
  orgId: number;
  orgOid: string;
  activeBranch: WorkspaceBranch;
  branches: WorkspaceBranch[];
  isOwner: boolean;
  onCreateBranch: () => void;
};

export function BranchSwitcher({
  userId,
  orgId,
  orgOid,
  activeBranch,
  branches,
  isOwner,
  onCreateBranch,
}: BranchSwitcherProps) {
  const [switchingId, setSwitchingId] = useState<number | null>(null);
  const currentPath = pathname();
  const { org } = useWorkspace();

  const handleSelectBranch = async (branch: WorkspaceBranch) => {
    if (branch.id === activeBranch.id) return;
    setSwitchingId(branch.id);
    try {
      const activeSession = await UserSessionModel.findOne({
        where: { user: userId, revokedAt: null },
        order: { id: "desc" },
      });
      if (activeSession) {
        await UserSessionModel.update({
          where: { id: activeSession.id },
          data: {
            activeOrganization: orgId,
            activeBranch: branch.id,
          },
        });
      }
      navigate(
        resolveWorkspaceSwitchHref({
          targetOrgOid: orgOid,
          targetBranchBid: branch.bid,
          currentSegments: currentPath.segments,
          isOwner,
          permissions: branch.permissions ?? org?.permissions,
          installedApps: org?.installedApps,
          preserveAppSubpath: true,
        }),
      );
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
            className="h-8 min-w-0 max-w-full gap-1.5 px-2 text-sm font-medium"
          />
        }
      >
        <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="max-w-[110px] truncate sm:max-w-[160px]">
          {activeBranch.name}
        </span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        sideOffset={12}
        className="w-64 rounded-xl border bg-popover p-1.5 shadow-lg"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
            Switch branch
          </DropdownMenuLabel>

          <div className="max-h-60 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {branches.map((branch) => {
              const isSelected = branch.id === activeBranch.id;
              const isSwitching = switchingId === branch.id;
              const subtitle = [
                branch.state,
                branch.isMain ? "Main" : null,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <DropdownMenuItem
                  key={branch.id}
                  disabled={isSwitching}
                  onClick={() => handleSelectBranch(branch)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5"
                >
                  <div
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-lg border",
                      isSelected
                        ? "border-primary/20 bg-primary/10 text-primary"
                        : "border-border/60 bg-muted/40 text-muted-foreground",
                    )}
                  >
                    <GitBranch className="size-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium leading-tight text-foreground">
                      {branch.name}
                    </p>
                    {subtitle && (
                      <p className="truncate text-[11px] text-muted-foreground">
                        {subtitle}
                      </p>
                    )}
                  </div>
                  {isSwitching ? (
                    <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
                  ) : (
                    isSelected && (
                      <Check className="size-4 shrink-0 text-primary" />
                    )
                  )}
                </DropdownMenuItem>
              );
            })}
          </div>
        </DropdownMenuGroup>

        {isOwner && (
          <>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem
              onClick={onCreateBranch}
              className="cursor-pointer gap-2.5 rounded-lg px-2 py-1.5 text-[13px] font-medium"
            >
              <Plus className="size-4 text-muted-foreground" />
              Create branch
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
