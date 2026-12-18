import type { ReactNode } from "react";
import {
  Activity,
  CreditCard,
  Palette,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import {
  SectionSidebarLayout,
  type SectionSidebarGroup,
} from "@/components/layout/SectionSidebarLayout";

export default function UserAccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const navGroups: SectionSidebarGroup[] = [
    {
      label: "Account",
      items: [
        {
          label: "Profile & Account",
          title: "Profile & Account",
          description: "Personal info & contact details",
          href: "/account",
          icon: User,
          exact: true,
        },
        {
          label: "Security & Sessions",
          title: "Security & Sessions",
          description: "Password & active devices",
          href: "/account/security",
          icon: ShieldCheck,
          exact: false,
        },
        {
          label: "Appearance",
          title: "Appearance",
          description: "Theme & display preferences",
          href: "/account/appearance",
          icon: Palette,
          exact: false,
        },
      ],
    },
    {
      label: "Billing",
      items: [
        {
          label: "Wallet & Billing",
          title: "Wallet & Billing",
          description: "Balance, top-ups & billing",
          href: "/account/wallet",
          icon: Wallet,
          exact: false,
        },
        {
          label: "Transactions",
          title: "Transactions",
          description: "Payment & credit ledger",
          href: "/account/transactions",
          icon: CreditCard,
          exact: false,
        },
        {
          label: "Usage",
          title: "Usage",
          description: "Resource & quota metrics",
          href: "/account/usage",
          icon: Activity,
          exact: false,
        },
      ],
    },
  ];

  return (
    <SectionSidebarLayout
      navGroups={navGroups}
      drawerTitle="Account"
      drawerDescription="Personal account & billing"
      defaultTitle="Account"
      backAction={{
        label: "Back to organizations",
        onClick: () => navigate("/"),
      }}
      scrollContainerClassName="p-4 md:p-8"
      contentClassName="mx-auto flex w-full max-w-4xl flex-col gap-6"
    >
      {children}
    </SectionSidebarLayout>
  );
}
