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
import { extractOwnerId, orgBranchHref, type WorkspaceOrg } from "@/lib/workspace";
import { UserOrganizationModel } from "../../xansql/main";

type UserOrgSwitcherProps = {
  userId: number;
  activeOrg: WorkspaceOrg;
  side: "right" | "top";
  onCreateOrg: () => void;
};

type QuickOrgEntry = {
  id: number;
  name: string;
  slug: string;
  logo: string | null;
  isOwner: boolean;
  branchCode: string;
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
  const { data: orgs } = useSync(async (): Promise<QuickOrgEntry[]> => {
    const rows = await UserOrganizationModel.find({
      where: { user: userId, status: "active" },
      select: {
        id: true,
        organization: { id: true, name: true, slug: true, logo: true, owner: true },
        branch: { id: true, name: true, code: true },
      },
      cache: true,
    });

    const seen = new Map<number, QuickOrgEntry>();
    for (const row of rows as any[]) {
      const org = row.organization;
      if (!org || seen.has(org.id)) continue;
      seen.set(org.id, {
        id: Number(org.id),
        name: String(org.name),
        slug: String(org.slug),
        logo: typeof org.logo === "string" ? org.logo : null,
        isOwner: extractOwnerId(org.owner) === userId,
        branchCode: row.branch?.code ? String(row.branch.code) : "MAIN",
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
          <AvatarFallback className="text-[11px] font-semibold">
            {getInitials(activeOrg.name)}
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
              {list.length}
            </Badge>
          </DropdownMenuLabel>

          {list.map((org) => {
            const isSelected = org.id === activeOrg.id;
            return (
              <DropdownMenuItem
                key={org.id}
                onClick={() => {
                  if (!isSelected) {
                    navigate(orgBranchHref(org.slug, org.branchCode));
                  }
                }}
                className="flex cursor-pointer items-center gap-2.5 py-2"
              >
                <Avatar className="size-7">
                  {org.logo && <AvatarImage src={org.logo} alt={org.name} />}
                  <AvatarFallback className="text-[11px] font-semibold">
                    {getInitials(org.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-medium">
                      {org.name}
                    </span>
                    {org.isOwner && (
                      <Badge variant="outline" className="h-4 px-1 text-[9px]">
                        Owner
                      </Badge>
                    )}
                  </div>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {org.branchName}
                  </span>
                </div>
                {isSelected && <Check className="size-4 shrink-0 text-primary" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() => navigate("/")}
          className="cursor-pointer gap-2 text-xs font-medium"
        >
          <LayoutGrid className="size-4" />
          All Organizations
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={onCreateOrg}
          className="cursor-pointer gap-2 text-xs font-medium"
        >
          <Plus className="size-4" />
          Create Organization
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
