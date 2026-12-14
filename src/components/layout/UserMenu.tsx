import { useEffect, useState } from "react";
import {
  Building2,
  LogOut,
  Monitor,
  Moon,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  User,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Auth, type AuthUser } from "@/auth/session";
import { resolveMediaUrl } from "@/lib/utils";

type ThemeMode = "light" | "dark" | "system";
const THEME_STORAGE_KEY = "xanifly-theme";

function applyThemeMode(mode: ThemeMode) {
  if (typeof window === "undefined") return;
  if (mode === "system") {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", prefersDark);
  } else {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    document.documentElement.classList.toggle("dark", mode === "dark");
  }
}

type UserMenuProps = {
  user: AuthUser;
  settingsHref?: string | null;
  onCreateOrg?: () => void;
};

function getInitials(name?: string | null): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function UserMenu({ user, settingsHref, onCreateOrg }: UserMenuProps) {
  const [theme, setTheme] = useState<ThemeMode>("system");

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    setTheme(saved === "light" || saved === "dark" ? saved : "system");

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemChange = (event: MediaQueryListEvent) => {
      if (!window.localStorage.getItem(THEME_STORAGE_KEY)) {
        document.documentElement.classList.toggle("dark", event.matches);
      }
    };

    media.addEventListener("change", handleSystemChange);
    return () => media.removeEventListener("change", handleSystemChange);
  }, []);

  const handleThemeChange = (value: string) => {
    const next: ThemeMode =
      value === "light" || value === "dark" ? value : "system";
    setTheme(next);
    applyThemeMode(next);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="flex items-center rounded-full border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="User menu"
          />
        }
      >
        <Avatar className="size-7">
          {resolveMediaUrl(user.avatar) && (
            <AvatarImage
              src={resolveMediaUrl(user.avatar)}
              alt={user.name ?? "User"}
            />
          )}
          <AvatarFallback className="text-xs font-semibold">
            {getInitials(user.name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={16} className="w-64 shadow-none">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-2.5 py-2">
            <Avatar className="size-8">
              {resolveMediaUrl(user.avatar) && (
                <AvatarImage
                  src={resolveMediaUrl(user.avatar)}
                  alt={user.name ?? "User"}
                />
              )}
              <AvatarFallback className="text-xs font-semibold">
                {getInitials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold text-foreground">
                  {user.name ?? "Account"}
                </span>
                {user.type === "admin" && (
                  <Badge variant="outline">Admin</Badge>
                )}
              </div>
              <span className="truncate text-xs font-normal text-muted-foreground">
                {user.email ?? user.phone ?? `User #${user.id}`}
              </span>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        {user.type === "user" && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => navigate("/account")}
                className="cursor-pointer gap-2"
              >
                <User />
                Profile &amp; Account
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate("/account/security")}
                className="cursor-pointer gap-2"
              >
                <ShieldCheck />
                Security &amp; Sessions
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate("/account/wallet")}
                className="cursor-pointer gap-2"
              >
                <Wallet />
                Wallet &amp; Billing
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem
                onClick={() => navigate("/")}
                className="cursor-pointer gap-2"
              >
                <Building2 />
                All Organizations
              </DropdownMenuItem>
              {onCreateOrg && (
                <DropdownMenuItem
                  onClick={onCreateOrg}
                  className="cursor-pointer gap-2"
                >
                  <Plus />
                  Create Organization
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
          </>
        )}

        {user.type === "admin" && settingsHref && (
          <DropdownMenuGroup>
            <DropdownMenuItem
              onClick={() => navigate(settingsHref)}
              className="cursor-pointer gap-2"
            >
              <Settings />
              System Settings
            </DropdownMenuItem>
          </DropdownMenuGroup>
        )}

        <DropdownMenuSeparator />

        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <span className="text-sm text-foreground">Theme</span>
          <Tabs
            value={theme}
            onValueChange={(value) => handleThemeChange(String(value))}
          >
            <TabsList className="group-data-horizontal/tabs:h-7 rounded-md p-0.5">
              <TabsTrigger
                value="light"
                className="size-6 rounded-sm p-0"
                aria-label="Light theme"
                title="Light"
              >
                <Sun className="size-3.5" />
              </TabsTrigger>
              <TabsTrigger
                value="dark"
                className="size-6 rounded-sm p-0"
                aria-label="Dark theme"
                title="Dark"
              >
                <Moon className="size-3.5" />
              </TabsTrigger>
              <TabsTrigger
                value="system"
                className="size-6 rounded-sm p-0"
                aria-label="System theme"
                title="System"
              >
                <Monitor className="size-3.5" />
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          variant="destructive"
          onClick={() => Auth.logout()}
          className="cursor-pointer gap-2"
        >
          <LogOut />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
