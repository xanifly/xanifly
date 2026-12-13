import { Building2, MapPin, Shield, Wallet } from "lucide-react";
import { navigate } from "xanix";
import { useStore } from "react-rock";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AuthUser } from "@/auth/session";
import {
  getActiveWorkspaceOrg,
  workspaceStore,
} from "@/stores/workspaceStore";
import { NotificationMenu } from "./NotificationMenu";
import { UserMenu } from "./UserMenu";

type TopNavProps = {
  user: AuthUser;
  title: string;
  onCreateOrg: () => void;
};

export function TopNav({ user, title, onCreateOrg }: TopNavProps) {
  const store = useStore(workspaceStore);
  const activeOrg = getActiveWorkspaceOrg();
  const wallet = store.getMeta("wallet");

  return (
    <header className="sticky top-0 z-30 flex h-[50px] shrink-0 items-center justify-between gap-3 border-b bg-card px-4 md:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="truncate text-sm font-semibold tracking-tight">
          {title}
        </h1>

        {user.type === "admin" ? (
          <Badge variant="secondary" className="hidden gap-1 sm:inline-flex">
            <Shield className="size-3" />
            Root Admin
          </Badge>
        ) : (
          activeOrg && (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Badge variant="outline" className="gap-1 font-normal">
                <Building2 className="size-3 text-muted-foreground" />
                {activeOrg.name}
              </Badge>
              <Badge variant="secondary" className="gap-1 font-normal">
                <MapPin className="size-3 text-muted-foreground" />
                {activeOrg.branchName}
              </Badge>
            </div>
          )
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {user.type === "user" && wallet && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate("/settings")}
            className={cn(
              "hidden h-7 gap-1.5 px-2 text-xs sm:inline-flex",
              wallet.status !== "active" &&
                "border-destructive/40 text-destructive",
            )}
          >
            <Wallet className="size-3.5" />
            <span className="font-mono font-medium">
              {wallet.currency} {wallet.balance.toFixed(2)}
            </span>
          </Button>
        )}

        <NotificationMenu userId={user.id} />
        <UserMenu user={user} onCreateOrg={onCreateOrg} />
      </div>
    </header>
  );
}
