import { useState } from "react";
import { Building2, Check, Plus } from "lucide-react";
import { useStore } from "react-rock";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AuthUser } from "@/auth/session";
import {
  getActiveWorkspaceOrg,
  switchWorkspaceOrganization,
  workspaceStore,
  type WorkspaceOrg,
} from "@/stores/workspaceStore";

type OrgSwitcherProps = {
  user: AuthUser;
  side: "right" | "top";
  onCreateOrg: () => void;
};

function getInitials(name?: string | null, fallback = "O"): string {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function OrgSwitcher({ user, side, onCreateOrg }: OrgSwitcherProps) {
  const store = useStore(workspaceStore);
  const organizations = store.rows as WorkspaceOrg[];
  const activeOrg = getActiveWorkspaceOrg();
  const [switchingId, setSwitchingId] = useState<number | null>(null);

  if (user.type !== "user") return null;

  const handleSwitch = async (organizationId: number) => {
    if (organizationId === activeOrg?.id) return;
    setSwitchingId(organizationId);
    try {
      await switchWorkspaceOrganization(user.id, organizationId);
    } finally {
      setSwitchingId(null);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex size-8 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={activeOrg ? `${activeOrg.name} — Switch organization` : "Switch organization"}
        title={activeOrg?.name ?? "Switch organization"}
      >
        <Avatar className="size-8">
          {activeOrg?.logo && (
            <AvatarImage src={activeOrg.logo} alt={activeOrg.name} />
          )}
          <AvatarFallback className="text-[11px] font-semibold">
            {activeOrg ? (
              getInitials(activeOrg.name, "O")
            ) : (
              <Building2 className="size-4 text-muted-foreground" />
            )}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={side}
        align="end"
        sideOffset={8}
        className="w-72 shadow-none"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            <span>Organizations</span>
            <Badge variant="secondary" className="text-[10px]">
              {organizations.length}
            </Badge>
          </DropdownMenuLabel>

          {organizations.length === 0 ? (
            <div className="px-2 py-3 text-center text-xs text-muted-foreground">
              No organizations yet.
            </div>
          ) : (
            organizations.map((org) => {
              const isSelected = org.id === activeOrg?.id;
              return (
                <DropdownMenuItem
                  key={org.id}
                  onClick={() => handleSwitch(org.id)}
                  className="flex cursor-pointer items-center gap-2.5 py-2"
                >
                  <Avatar className="size-7">
                    {org.logo && <AvatarImage src={org.logo} alt={org.name} />}
                    <AvatarFallback className="text-[11px] font-semibold">
                      {getInitials(org.name, "O")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-medium">
                        {org.name}
                      </span>
                      {org.isOwner && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1 text-[9px]"
                        >
                          Owner
                        </Badge>
                      )}
                    </div>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {org.branchName}
                    </span>
                  </div>
                  {switchingId === org.id ? (
                    <span className="size-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  ) : (
                    isSelected && (
                      <Check className="size-4 shrink-0 text-primary" />
                    )
                  )}
                </DropdownMenuItem>
              );
            })
          )}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={onCreateOrg}
          className="cursor-pointer gap-2 font-medium text-primary"
        >
          <Plus className="size-4" />
          Create Organization
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
