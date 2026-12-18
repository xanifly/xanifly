import type { ReactNode } from "react";
import {
  BarChart3,
  FolderTree,
  Package,
  Scale,
  Sliders,
  Tag,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { cn, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { Button, ScrollArea } from "xanos/ui";

export default function ProductsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = useUserBranchWorkspace();
  const currentPath = pathname();

  if (!workspace) return null;

  const { org, branch } = workspace;
  const baseHref = `${orgBranchHref(org.oid, branch.bid)}/products`;

  const navGroups = [
    {
      label: "Catalog",
      items: [
        {
          label: "All Products",
          href: baseHref,
          icon: Package,
          exact: true,
        },
        {
          label: "Categories",
          href: `${baseHref}/categories`,
          icon: FolderTree,
          exact: false,
        },
        {
          label: "Brands",
          href: `${baseHref}/brands`,
          icon: Tag,
          exact: false,
        },
      ],
    },
    {
      label: "Variants & Units",
      items: [
        {
          label: "Attributes",
          href: `${baseHref}/attributes`,
          icon: Sliders,
          exact: false,
        },
        {
          label: "Units",
          href: `${baseHref}/units`,
          icon: Scale,
          exact: false,
        },
      ],
    },
    {
      label: "Analytics",
      items: [
        {
          label: "Reports",
          href: `${baseHref}/reports`,
          icon: BarChart3,
          exact: false,
        },
      ],
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside className="w-full shrink-0 border-b bg-card md:h-full md:w-60 md:border-r md:border-b-0">
        <ScrollArea className="w-full md:h-full">
          <div className="flex flex-col gap-4 px-3 py-3 md:py-4">
            {navGroups.map((group) => (
              <div key={group.label} className="flex flex-col gap-1">
                <div className="hidden px-2.5 pb-1 text-xs font-medium text-muted-foreground/75 md:block">
                  {group.label}
                </div>
                <nav className="flex flex-row gap-1 overflow-x-auto no-scrollbar md:flex-col md:overflow-visible">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = currentPath.is(item.href, {
                      exact: item.exact,
                    });
                    return (
                      <Button
                        key={item.href}
                        type="button"
                        variant={active ? "secondary" : "ghost"}
                        size="sm"
                        onClick={() => navigate(item.href)}
                        className={cn(
                          "shrink-0 justify-start md:w-full",
                          active
                            ? "font-medium text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Icon
                          data-icon="inline-start"
                          className={cn(
                            active
                              ? "text-foreground"
                              : "text-muted-foreground/80",
                          )}
                        />
                        {item.label}
                      </Button>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>
        </ScrollArea>
      </aside>

      <ScrollArea className="min-h-0 min-w-0 flex-1">
        <div className="p-4 md:p-6">
          <div className="flex w-full flex-col gap-6">
            {children}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
