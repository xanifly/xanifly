import { Building2, Check, LayoutGrid, Plus } from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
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
import { Skeleton } from "@/components/ui/skeleton";
import type { WorkspaceOrg } from "@/hooks";
import { extractOwnerId, orgBranchHref } from "@/lib/utils";
import { UserOrganizationModel } from "../../../../xansql/main";

type UserOrgSwitcherProps = {
  userId: number;
  activeOrg: WorkspaceOrg;
  side: "right" | "top";
  onCreateOrg: () => void;
};

type QuickOrgEntry = {
  id: number;
  name: string;
  oid: string;
  logo: string | null;
  isOwner: boolean;
  branchBid: string;
  branchName: string;
};

function getInitials(name?: string | null): string {
  if (!name) return "O";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function UserOrgSwitcher({
  userId,
  activeOrg,
  side,
  onCreateOrg,
}: UserOrgSwitcherProps) {
  const { data: orgs, isLoading } = useSync(async (): Promise<QuickOrgEntry[]> => {
    const rows = await UserOrganizationModel.find({
      where: { user: userId, status: "active" },
      select: {
        id: true,
        organization: { id: true, name: true, oid: true, logo: true, owner: true },
        branch: { id: true, name: true, bid: true },
      },
    });

    const seen = new Map<number, QuickOrgEntry>();
    for (const row of rows as any[]) {
      const org = row.organization;
      if (!org || seen.has(org.id)) continue;
      seen.set(org.id, {
        id: Number(org.id),
        name: String(org.name),
        oid: String(org.oid),
        logo: typeof org.logo === "string" ? org.logo : null,
        isOwner: extractOwnerId(org.owner) === userId,
        branchBid: row.branch?.bid ? String(row.branch.bid) : "",
        branchName: row.branch?.name ? String(row.branch.name) : "Main Branch",
      });
    }
    return Array.from(seen.values());
  }, [userId, activeOrg.id]);

  const list = orgs ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex size-8 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`${activeOrg.name} — Switch organization`}
        title={activeOrg.name}
      >
        <Avatar className="size-8">
          {activeOrg.logo && (
            <AvatarImage src={activeOrg.logo} alt={activeOrg.name} />
          )}
          <AvatarFallback className="text-xs font-semibold">
            {getInitials(activeOrg.name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={side}
        align="end"
        sideOffset={16}
        className="w-72 shadow-none"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            <span>Organizations</span>
            <Badge variant="secondary">{list.length}</Badge>
          </DropdownMenuLabel>

          {isLoading ? (
            <div className="flex flex-col gap-2 px-2 py-1.5">
              {[0, 1].map((idx) => (
                <div key={idx} className="flex items-center gap-2.5 py-1">
                  <Skeleton className="size-7 rounded-full" />
                  <div className="flex flex-1 flex-col gap-1">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            list.map((org) => {
              const isSelected = org.id === activeOrg.id;
              return (
                <DropdownMenuItem
                  key={org.id}
                  onClick={() => {
                    if (!isSelected) {
                      navigate(
                        org.branchBid
                          ? orgBranchHref(org.oid, org.branchBid)
                          : `/${encodeURIComponent(org.oid)}`,
                      );
                    }
                  }}
                  className="flex cursor-pointer items-center gap-2.5 py-2"
                >
                  <Avatar className="size-7">
                    {org.logo && <AvatarImage src={org.logo} alt={org.name} />}
                    <AvatarFallback className="text-xs font-semibold">
                      {getInitials(org.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">
                        {org.name}
                      </span>
                      {org.isOwner && (
                        <Badge variant="outline">Owner</Badge>
                      )}
                    </div>
                    <span className="truncate text-xs text-muted-foreground">
                      {org.branchName}
                    </span>
                  </div>
                  {isSelected && <Check className="size-4 shrink-0 text-primary" />}
                </DropdownMenuItem>
              );
            })
          )}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() => navigate("/")}
          className="cursor-pointer gap-2 text-sm font-medium"
        >
          <LayoutGrid className="size-4" />
          All Organizations
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={onCreateOrg}
          className="cursor-pointer gap-2 text-sm font-medium"
        >
          <Plus className="size-4" />
          Create Organization
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
