import { ArrowUpRight, LayoutGrid, Plus } from "lucide-react";
import { navigate, pathname } from "xanix";
import { useSync } from "xansync";
import { cn } from "cn";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import {
  DEFAULT_BUSINESS_TYPE,
  getBusinessTypeDefinition,
  getRequiredAppIdsForBusinessType,
} from "@/config/businessApps";
import type { WorkspaceOrg } from "@/hooks";
import { getRegisteredApps } from "@/lib/appRegistry";
import { extractOwnerId } from "@/lib/utils";
import { resolveWorkspaceSwitchHref } from "@/lib/workspaceSwitch";
import {
  OrganizationAppModel,
  UserOrganizationModel,
} from "xanos/db";

type UserOrgSwitcherProps = {
  userId: number;
  activeOrg: WorkspaceOrg;
  side: "right" | "top";
  onCreateOrg: () => void;
  triggerClassName?: string;
  avatarClassName?: string;
};

type QuickOrgEntry = {
  id: number;
  name: string;
  oid: string;
  businessType: string;
  logo: string | null;
  isOwner: boolean;
  permissions: string[];
  branchBid: string;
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
  triggerClassName,
  avatarClassName,
}: UserOrgSwitcherProps) {
  const currentPath = pathname();
  const { data: orgs, isLoading } = useSync(async (): Promise<QuickOrgEntry[]> => {
    const rows = await UserOrganizationModel.find({
      where: { user: userId, status: "active" },
      select: {
        id: true,
        permissions: true,
        organization: {
          id: true,
          name: true,
          oid: true,
          businessType: true,
          logo: true,
          owner: true,
        },
        branch: { id: true, bid: true },
      },
      order: { isDefault: "desc", id: "asc" },
    });

    const seen = new Map<number, QuickOrgEntry>();
    for (const row of rows as any[]) {
      const org = row.organization;
      if (!org || seen.has(org.id)) continue;
      const isOwner = extractOwnerId(org.owner) === userId;
      seen.set(org.id, {
        id: Number(org.id),
        name: String(org.name),
        oid: String(org.oid),
        businessType: String(org.businessType || DEFAULT_BUSINESS_TYPE),
        logo: typeof org.logo === "string" ? org.logo : null,
        isOwner,
        permissions: isOwner
          ? ["*"]
          : Array.isArray(row.permissions)
            ? row.permissions
            : [],
        branchBid: row.branch?.bid ? String(row.branch.bid) : "",
      });
    }
    return Array.from(seen.values());
  }, [userId, activeOrg.id]);

  const otherOrgs = (orgs ?? []).filter((org) => org.id !== activeOrg.id);
  const businessLabel =
    getBusinessTypeDefinition(activeOrg.businessType)?.label ??
    activeOrg.businessType;

  const handleSelectOrg = async (org: QuickOrgEntry) => {
    if (!org.branchBid) {
      navigate(`/${encodeURIComponent(org.oid)}`);
      return;
    }

    const segments = currentPath.segments;
    const head = segments[2] ?? "";
    const isAppRoute =
      Boolean(head) &&
      head !== "settings" &&
      getRegisteredApps("organization").some((app) => app.id === head);

    let installedApps: string[] = [];
    if (isAppRoute) {
      const orgApps = await OrganizationAppModel.find({
        where: { organization: org.id },
        cache: true,
      });
      installedApps = Array.from(
        new Set([
          ...getRequiredAppIdsForBusinessType(org.businessType),
          ...(orgApps as any[]).map((a) => String(a.app)),
        ]),
      );
    }

    navigate(
      resolveWorkspaceSwitchHref({
        targetOrgOid: org.oid,
        targetBranchBid: org.branchBid,
        currentSegments: segments,
        isOwner: org.isOwner,
        permissions: org.permissions,
        installedApps,
      }),
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex size-8 cursor-pointer items-center justify-center rounded-full ring-1 ring-border transition hover:ring-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          triggerClassName,
        )}
        aria-label={`${activeOrg.name} — Switch organization`}
        title={activeOrg.name}
      >
        <Avatar className={cn("size-8", avatarClassName)}>
          {activeOrg.logo && (
            <AvatarImage src={activeOrg.logo} alt={activeOrg.name} />
          )}
          <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
            {getInitials(activeOrg.name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        side={side}
        align="end"
        sideOffset={12}
        className="w-64 rounded-xl border bg-popover p-1.5 shadow-lg"
      >
        <div className="flex items-center gap-2.5 px-2 py-2">
          <Avatar className="size-9 shrink-0 ring-1 ring-border/70">
            {activeOrg.logo && (
              <AvatarImage src={activeOrg.logo} alt={activeOrg.name} />
            )}
            <AvatarFallback className="bg-muted text-xs font-semibold text-foreground">
              {getInitials(activeOrg.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight text-foreground">
              {activeOrg.name}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {businessLabel} · {activeOrg.isOwner ? "Owner" : "Member"}
            </p>
          </div>
        </div>

        {(isLoading || otherOrgs.length > 0) && (
          <>
            <DropdownMenuSeparator className="my-1" />

            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2 py-1 text-[11px] font-medium text-muted-foreground">
                Switch organization
              </DropdownMenuLabel>

              {isLoading ? (
                <div className="flex flex-col gap-1 px-2 py-1">
                  {[0, 1].map((idx) => (
                    <div key={idx} className="flex items-center gap-2.5 py-1">
                      <Skeleton className="size-6 shrink-0 rounded-full" />
                      <Skeleton className="h-3.5 flex-1" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {otherOrgs.map((org) => (
                    <DropdownMenuItem
                      key={org.id}
                      onClick={() => handleSelectOrg(org)}
                      className="group flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5"
                    >
                      <Avatar className="size-6 shrink-0 ring-1 ring-border/60">
                        {org.logo && (
                          <AvatarImage src={org.logo} alt={org.name} />
                        )}
                        <AvatarFallback className="bg-muted text-[10px] font-semibold text-foreground">
                          {getInitials(org.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium leading-tight text-foreground">
                          {org.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {org.isOwner ? "Owner" : "Member"}
                        </p>
                      </div>
                      <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100" />
                    </DropdownMenuItem>
                  ))}
                </div>
              )}
            </DropdownMenuGroup>
          </>
        )}

        <DropdownMenuSeparator className="my-1" />

        <DropdownMenuItem
          onClick={onCreateOrg}
          className="cursor-pointer gap-2.5 rounded-lg px-2 py-1.5 text-[13px] font-medium"
        >
          <Plus className="size-4 text-muted-foreground" />
          Create organization
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => navigate("/")}
          className="cursor-pointer gap-2.5 rounded-lg px-2 py-1.5 text-[13px] font-medium"
        >
          <LayoutGrid className="size-4 text-muted-foreground" />
          All organizations
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
