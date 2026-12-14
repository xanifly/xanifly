import type { ReactNode } from "react";
import {
  Building2,
  GitBranch,
  LayoutGrid,
  Users,
  Wallet,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { BUSINESS_TYPES, type BusinessTypeKey } from "@/config/businessApps";
import { orgBranchHref, useUserBranchWorkspace } from "@/lib/workspace";

export default function OrganizationSettingsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.slug, branch.code)}/settings`;
  const typeLabel =
    BUSINESS_TYPES[org.businessType as BusinessTypeKey]?.label ??
    org.businessType;

  const navItems = [
    {
      label: "General",
      href: baseHref,
      icon: Building2,
      exact: true,
      ownerOnly: false,
    },
    {
      label: "Branches",
      href: `${baseHref}/branches`,
      icon: GitBranch,
      exact: false,
      ownerOnly: true,
    },
    {
      label: "Team",
      href: `${baseHref}/team`,
      icon: Users,
      exact: false,
      ownerOnly: true,
    },
    {
      label: "Apps",
      href: `${baseHref}/apps`,
      icon: LayoutGrid,
      exact: false,
      ownerOnly: true,
    },
    {
      label: "Wallet",
      href: `${baseHref}/wallet`,
      icon: Wallet,
      exact: false,
      ownerOnly: false,
    },
  ].filter((item) => !item.ownerOnly || org.isOwner);

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="w-full shrink-0 border-b bg-card md:sticky md:top-[50px] md:h-[calc(100vh-50px)] md:w-64 md:border-r md:border-b-0">
        <div className="flex flex-col gap-1 px-3 py-3 md:py-4">
          <div className="hidden px-2.5 pb-1.5 text-xs font-medium text-muted-foreground md:block">
            Settings
          </div>
          <nav className="flex flex-row gap-1 overflow-x-auto no-scrollbar md:flex-col md:overflow-visible">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = currentPath.is(item.href, { exact: item.exact });
              return (
                <Button
                  key={item.href}
                  type="button"
                  variant={active ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => navigate(item.href)}
                  className="shrink-0 justify-start md:w-full"
                >
                  <Icon data-icon="inline-start" />
                  {item.label}
                </Button>
              );
            })}
          </nav>
        </div>
      </aside>

      <div className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold tracking-tight">
                {org.isOwner ? "Organization Settings" : "Organization Information"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {org.isOwner
                  ? `Manage workspace settings, branches, team members, and apps for ${org.name}.`
                  : `Viewing workspace details for ${org.name}. Contact the owner to make changes.`}
              </p>
            </div>
            <Badge variant="secondary">{typeLabel}</Badge>
          </div>

          <Separator />

          {children}
        </div>
      </div>
    </div>
  );
}
