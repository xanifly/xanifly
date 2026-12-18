import type { ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  CreditCard,
  Palette,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { navigate, pathname } from "xanix";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function UserAccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const currentPath = pathname();

  const navGroups = [
    {
      label: "Account",
      items: [
        {
          label: "Profile & Account",
          href: "/account",
          icon: User,
          exact: true,
        },
        {
          label: "Security & Sessions",
          href: "/account/security",
          icon: ShieldCheck,
          exact: false,
        },
        {
          label: "Appearance",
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
          href: "/account/wallet",
          icon: Wallet,
          exact: false,
        },
        {
          label: "Transactions",
          href: "/account/transactions",
          icon: CreditCard,
          exact: false,
        },
        {
          label: "Usage",
          href: "/account/usage",
          icon: Activity,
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
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate("/")}
              className="hidden justify-start text-muted-foreground md:inline-flex md:w-full"
            >
              <ArrowLeft data-icon="inline-start" />
              Back to organizations
            </Button>

            {navGroups.map((group) => (
              <div key={group.label} className="flex flex-col gap-1">
                <div className="hidden px-2.5 pb-1 text-xs font-medium text-muted-foreground md:block">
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
                        className="shrink-0 justify-start md:w-full"
                      >
                        <Icon data-icon="inline-start" />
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
        <div className="p-4 md:p-8">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
            {children}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
