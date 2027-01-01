import type { ReactNode } from "react";
import {
  FolderTree,
  LayoutDashboard,
  Package,
  Printer,
  Scale,
  Settings,
  Sliders,
  Star,
  Tag,
} from "lucide-react";
import { pathname } from "xanix";
import { orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { SectionSidebarLayout, type SectionSidebarGroup } from "xanos/ui";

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
  const hasRatingsApp = org.installedApps.includes("ratings");
  const isLabelsRoute = currentPath.is(`${baseHref}/labels`, { exact: true });

  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Catalog",
      items: [
        {
          label: "Overview",
          title: "Products Overview",
          description: "Catalog health, pricing & performance",
          href: baseHref,
          icon: LayoutDashboard,
          exact: true,
        },
        {
          label: "All Products",
          title: "All Products",
          description: "Manage catalog items, pricing & variants",
          href: `${baseHref}/list`,
          icon: Package,
          exact: false,
        },
        {
          label: "Barcode Labels",
          title: "Barcode Labels",
          description: "Generate & print scannable barcode stickers",
          href: `${baseHref}/labels`,
          icon: Printer,
          exact: false,
        },
        {
          label: "Categories",
          title: "Categories",
          description: "Organize catalog hierarchy",
          href: `${baseHref}/categories`,
          icon: FolderTree,
          exact: false,
        },
        {
          label: "Brands",
          title: "Brands",
          description: "Manage product brands",
          href: `${baseHref}/brands`,
          icon: Tag,
          exact: false,
        },
        ...(hasRatingsApp
          ? [
              {
                label: "Ratings",
                title: "Product Ratings",
                description: "Quality & customer reviews for products",
                href: `${baseHref}/ratings`,
                icon: Star,
                exact: true,
              },
            ]
          : []),
        {
          label: "Settings",
          title: "Product Settings",
          description: "SKU prefix, default tax, stock alerts & barcode size",
          href: `${baseHref}/settings`,
          icon: Settings,
          exact: true,
        },
      ],
    },
    {
      label: "Variants & Units",
      items: [
        {
          label: "Attributes",
          title: "Attributes",
          description: "Variant options & values",
          href: `${baseHref}/attributes`,
          icon: Sliders,
          exact: false,
        },
        {
          label: "Units",
          title: "Units",
          description: "Measurement & packaging units",
          href: `${baseHref}/units`,
          icon: Scale,
          exact: false,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Products"
      drawerDescription="Catalog & product setup"
      defaultTitle="Products"
      disableScroll={isLabelsRoute}
    >
      {children}
    </SectionSidebarLayout>
  );
}
