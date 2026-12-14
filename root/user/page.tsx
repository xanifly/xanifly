import { useMemo, useState } from "react";
import {
  AlertCircleIcon,
  Building2,
  Loader2,
  Plus,
  Search,
  Settings,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { Auth } from "@/auth/session";
import { BUSINESS_TYPES, type BusinessTypeKey } from "@/config/businessApps";
import type { WorkspacePendingInvitation } from "@/hooks";
import { orgBranchHref } from "@/lib/utils";
import {
  BranchModel,
  OrganizationInvitationModel,
  UserOrganizationModel,
  UserSessionModel,
} from "../../xansql/main";

type OrgCardEntry = {
  id: number;
  name: string;
  oid: string;
  logo: string | null;
  businessType: string;
  currency: string;
  branchBid: string;
  branchCount: number;
};

function OrgItemIcon({
  name,
  logo,
}: {
  name: string;
  logo: string | null;
}) {
  if (logo) {
    return (
      <ItemMedia variant="image">
        <Avatar className="size-10 rounded-full">
          <AvatarImage src={logo} alt={name} />
          <AvatarFallback>
            <Building2 />
          </AvatarFallback>
        </Avatar>
      </ItemMedia>
    );
  }

  return (
    <ItemMedia variant="icon" className="size-10 rounded-full border bg-muted">
      <Building2 />
    </ItemMedia>
  );
}

function mapInvitationRow(row: any): WorkspacePendingInvitation | null {
  const org = row?.organization;
  const branch = row?.branch;
  const organizationId =
    typeof org === "object" && org !== null ? Number(org.id) : Number(org ?? 0);
  const branchId =
    typeof branch === "object" && branch !== null
      ? Number(branch.id)
      : Number(branch ?? 0);
  if (!organizationId || !branchId) return null;

  return {
    id: Number(row.id),
    organizationId,
    organizationName:
      typeof org === "object" && org?.name ? String(org.name) : "Organization",
    organizationLogo:
      typeof org === "object" && typeof org?.logo === "string"
        ? org.logo
        : null,
    branchId,
    branchName:
      typeof branch === "object" && branch?.name
        ? String(branch.name)
        : "Main Branch",
    branchBid:
      typeof branch === "object" && branch?.bid ? String(branch.bid) : "",
    invitedByName:
      typeof row?.invitedBy === "object" && row.invitedBy?.name
        ? String(row.invitedBy.name)
        : null,
    permissions: Array.isArray(row.permissions) ? row.permissions : [],
    expiresAt:
      row.expiresAt instanceof Date
        ? row.expiresAt.toISOString()
        : String(row.expiresAt),
  };
}

export default function UserOrganizationsPage() {
  const user = Auth.data()!;
  const [searchQuery, setSearchQuery] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const {
    data: orgsData,
    isLoading: orgsLoading,
    reload: reloadOrgs,
  } = useSync(async (): Promise<OrgCardEntry[]> => {
    const memberships = await UserOrganizationModel.find({
      where: { user: user.id, status: "active" },
      select: {
        id: true,
        organization: {
          id: true,
          name: true,
          oid: true,
          businessType: true,
          logo: true,
          currency: true,
        },
        branch: { id: true, bid: true },
      },
    });

    const orgIds = Array.from(
      new Set(
        (memberships as any[])
          .map((m) => m.organization?.id)
          .filter((id): id is number => typeof id === "number"),
      ),
    );

    const branchRows = orgIds.length
      ? await BranchModel.find({
          where: { organization: { in: orgIds }, status: "active" },
          select: { id: true, organization: true, bid: true, isMain: true },
          order: { isMain: "desc", id: "asc" },
          cache: true,
        })
      : [];

    const branchInfoByOrg = new Map<
      number,
      { count: number; defaultBid: string }
    >();
    for (const b of branchRows as any[]) {
      const orgId =
        typeof b.organization === "object" && b.organization !== null
          ? Number(b.organization.id)
          : Number(b.organization ?? 0);
      if (!orgId) continue;
      const current = branchInfoByOrg.get(orgId);
      if (!current) {
        branchInfoByOrg.set(orgId, {
          count: 1,
          defaultBid: String(b.bid || ""),
        });
      } else {
        current.count += 1;
      }
    }

    const seen = new Map<number, OrgCardEntry>();
    for (const m of memberships as any[]) {
      const org = m.organization;
      if (!org || seen.has(org.id)) continue;
      const bInfo = branchInfoByOrg.get(org.id);
      seen.set(org.id, {
        id: Number(org.id),
        name: String(org.name),
        oid: String(org.oid),
        logo: typeof org.logo === "string" ? org.logo : null,
        businessType: String(org.businessType || "retail_store"),
        currency: String(org.currency || "USD"),
        branchBid: m.branch?.bid
          ? String(m.branch.bid)
          : bInfo?.defaultBid ?? "",
        branchCount: bInfo?.count ?? 1,
      });
    }

    return Array.from(seen.values());
  }, [user.id]);

  const {
    data: invitations,
    isLoading: invitesLoading,
    reload: reloadInvitations,
  } = useSync(async (): Promise<WorkspacePendingInvitation[]> => {
    const cleanEmail = user.email?.trim().toLowerCase() || null;
    const cleanPhone = user.phone?.trim() || null;
    if (!cleanEmail && !cleanPhone) return [];

    const select = {
      id: true,
      permissions: true,
      expiresAt: true,
      organization: { id: true, name: true, logo: true },
      branch: { id: true, name: true, bid: true },
      invitedBy: { id: true, name: true },
    } as const;

    const [emailRows, phoneRows] = await Promise.all([
      cleanEmail
        ? OrganizationInvitationModel.find({
            where: { email: cleanEmail, status: "pending" },
            select,
            order: { id: "desc" },
          })
        : Promise.resolve([]),
      cleanPhone
        ? OrganizationInvitationModel.find({
            where: { phone: cleanPhone, status: "pending" },
            select,
            order: { id: "desc" },
          })
        : Promise.resolve([]),
    ]);

    const now = Date.now();
    const byId = new Map<number, WorkspacePendingInvitation>();
    for (const row of [...(emailRows as any[]), ...(phoneRows as any[])]) {
      const mapped = mapInvitationRow(row);
      if (!mapped) continue;
      if (new Date(mapped.expiresAt).getTime() < now) continue;
      if (!byId.has(mapped.id)) {
        byId.set(mapped.id, mapped);
      }
    }
    return Array.from(byId.values());
  }, [user.id, user.email, user.phone]);

  const orgs = orgsData ?? [];
  const invitationList = invitations ?? [];
  const isLoaded = !orgsLoading && !invitesLoading;
  const hasAnyItem = orgs.length > 0 || invitationList.length > 0;

  const needle = searchQuery.trim().toLowerCase();
  const filteredInvitations = useMemo(() => {
    if (!needle) return invitationList;
    return invitationList.filter(
      (inv) =>
        inv.organizationName.toLowerCase().includes(needle) ||
        inv.branchName.toLowerCase().includes(needle),
    );
  }, [invitationList, needle]);

  const filteredOrgs = useMemo(() => {
    if (!needle) return orgs;
    return orgs.filter((org) => org.name.toLowerCase().includes(needle));
  }, [orgs, needle]);

  const hasFilteredResults =
    filteredInvitations.length > 0 || filteredOrgs.length > 0;

  const handleAcceptInvitation = async (invitationId: number) => {
    setError(null);
    setBusyKey(`accept-${invitationId}`);
    try {
      const row = (await OrganizationInvitationModel.findOne({
        where: { id: invitationId, status: "pending" },
        select: {
          id: true,
          permissions: true,
          expiresAt: true,
          organization: { id: true, oid: true },
          branch: { id: true, bid: true },
        },
      })) as any;

      if (!row || new Date(row.expiresAt).getTime() < Date.now()) {
        throw new Error("This invitation is invalid or has expired");
      }

      const orgId =
        typeof row.organization === "object" && row.organization !== null
          ? Number(row.organization.id)
          : Number(row.organization);
      const orgOid =
        typeof row.organization === "object" && row.organization?.oid
          ? String(row.organization.oid)
          : "";
      const branchId =
        typeof row.branch === "object" && row.branch !== null
          ? Number(row.branch.id)
          : Number(row.branch);
      const branchBid =
        typeof row.branch === "object" && row.branch?.bid
          ? String(row.branch.bid)
          : "";

      const existing = await UserOrganizationModel.findOne({
        where: { user: user.id, organization: orgId },
      });

      if (!existing) {
        const existingCount = await UserOrganizationModel.count({
          user: user.id,
          status: "active",
        });
        await UserOrganizationModel.create({
          data: {
            user: user.id,
            organization: orgId,
            branch: branchId,
            permissions: Array.isArray(row.permissions) ? row.permissions : [],
            isDefault: existingCount === 0,
            status: "active",
          },
        });
      } else if (existing.status !== "active") {
        await UserOrganizationModel.update({
          where: { id: existing.id },
          data: { status: "active" },
        });
      }

      await OrganizationInvitationModel.update({
        where: { id: invitationId },
        data: { status: "accepted", acceptedAt: new Date() },
      });

      const activeSession = await UserSessionModel.findOne({
        where: { user: user.id, revokedAt: null },
        order: { id: "desc" },
      });
      if (activeSession) {
        await UserSessionModel.update({
          where: { id: activeSession.id },
          data: {
            activeOrganization: orgId,
            activeBranch: branchId,
          },
        });
      }

      await Promise.all([reloadOrgs(), reloadInvitations()]);
      if (orgOid && branchBid) {
        navigate(orgBranchHref(orgOid, branchBid));
      } else if (orgOid) {
        navigate(`/${encodeURIComponent(orgOid)}`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to accept invitation",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeclineInvitation = async (invitationId: number) => {
    setError(null);
    setBusyKey(`decline-${invitationId}`);
    try {
      await OrganizationInvitationModel.update({
        where: { id: invitationId },
        data: { status: "revoked" },
      });
      await reloadInvitations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to decline invitation",
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        Your organizations
      </h1>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!isLoaded && !hasAnyItem ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Skeleton className="h-9 w-full sm:w-80" />
            <Skeleton className="h-8 w-36" />
          </div>
          <ItemGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <Item key={idx} variant="outline" className="bg-card">
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <ItemContent className="min-w-0">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-44" />
                </ItemContent>
                <ItemActions>
                  <Skeleton className="size-8 rounded-md" />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </div>
      ) : !hasAnyItem ? (
        <Empty className="bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>No organizations yet</EmptyTitle>
            <EmptyDescription>
              Create your first organization or accept a team invitation to
              start managing your branches and apps.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" onClick={() => navigate("/create-org")}>
              <Plus data-icon="inline-start" />
              New organization
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <InputGroup className="w-full bg-card sm:max-w-xs">
              <InputGroupAddon align="inline-start">
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Search for an organization"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </InputGroup>

            <Button
              type="button"
              size="sm"
              onClick={() => navigate("/create-org")}
            >
              <Plus data-icon="inline-start" />
              New organization
            </Button>
          </div>

          {!hasFilteredResults ? (
            <Empty className="bg-card">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Search />
                </EmptyMedia>
                <EmptyTitle>No organizations found</EmptyTitle>
                <EmptyDescription>
                  No organizations matched &ldquo;{searchQuery.trim()}&rdquo;.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                >
                  Clear search
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <ItemGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredInvitations.map((inv) => {
                const accepting = busyKey === `accept-${inv.id}`;
                const declining = busyKey === `decline-${inv.id}`;
                const disabled = Boolean(busyKey);

                return (
                  <Item
                    key={`inv-${inv.id}`}
                    variant="outline"
                    className="bg-card"
                  >
                    <OrgItemIcon
                      name={inv.organizationName}
                      logo={inv.organizationLogo}
                    />
                    <ItemContent className="min-w-0">
                      <ItemTitle className="w-full truncate">
                        <span className="truncate">{inv.organizationName}</span>
                        <Badge variant="outline">Pending</Badge>
                      </ItemTitle>
                      <ItemDescription className="truncate">
                        {inv.branchName}
                        {inv.invitedByName ? ` · ${inv.invitedByName}` : ""}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={disabled}
                        onClick={() => handleDeclineInvitation(inv.id)}
                      >
                        {declining && (
                          <Loader2
                            data-icon="inline-start"
                            className="animate-spin"
                          />
                        )}
                        Decline
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        disabled={disabled}
                        onClick={() => handleAcceptInvitation(inv.id)}
                      >
                        {accepting && (
                          <Loader2
                            data-icon="inline-start"
                            className="animate-spin"
                          />
                        )}
                        Accept
                      </Button>
                    </ItemActions>
                  </Item>
                );
              })}

              {filteredOrgs.map((org) => {
                const typeLabel =
                  BUSINESS_TYPES[org.businessType as BusinessTypeKey]?.label ??
                  org.businessType;
                const branchWord =
                  org.branchCount === 1 ? "branch" : "branches";
                const orgHref = org.branchBid
                  ? orgBranchHref(org.oid, org.branchBid)
                  : `/${encodeURIComponent(org.oid)}`;

                return (
                  <Item
                    key={org.id}
                    variant="outline"
                    className="cursor-pointer bg-card transition-colors hover:border-foreground/25"
                    onClick={() => navigate(orgHref)}
                  >
                    <OrgItemIcon name={org.name} logo={org.logo} />
                    <ItemContent className="min-w-0">
                      <ItemTitle className="w-full truncate">
                        <span className="truncate">{org.name}</span>
                      </ItemTitle>
                      <ItemDescription className="truncate">
                        {typeLabel} · {org.branchCount} {branchWord} ·{" "}
                        {org.currency}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Settings for ${org.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`${orgHref}/settings`);
                        }}
                      >
                        <Settings />
                      </Button>
                    </ItemActions>
                  </Item>
                );
              })}
            </ItemGroup>
          )}
        </div>
      )}
    </div>
  );
}
