import { useEffect, useState } from "react";
import {
  Building2,
  LogOut,
  Monitor,
  Moon,
  Plus,
  Settings,
  Sun,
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
          {user.avatar && (
            <AvatarImage src={user.avatar} alt={user.name ?? "User"} />
          )}
          <AvatarFallback className="text-[11px] font-semibold">
            {getInitials(user.name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-60 shadow-none">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-foreground">
                {user.name ?? "Account"}
              </span>
              <Badge variant="outline" className="h-4 px-1 text-[10px] capitalize">
                {user.type}
              </Badge>
            </div>
            <span className="truncate text-[11px] font-normal text-muted-foreground">
              {user.email ?? user.phone ?? `User #${user.id}`}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        {user.type === "user" && (
          <DropdownMenuItem
            onClick={() => navigate("/")}
            className="cursor-pointer gap-2"
          >
            <Building2 className="size-4" />
            All Organizations
          </DropdownMenuItem>
        )}

        {settingsHref && (
          <DropdownMenuItem
            onClick={() => navigate(settingsHref)}
            className="cursor-pointer gap-2"
          >
            <Settings className="size-4" />
            {user.type === "admin" ? "System Settings" : "Organization Settings"}
          </DropdownMenuItem>
        )}

        {user.type === "user" && onCreateOrg && (
          <DropdownMenuItem
            onClick={onCreateOrg}
            className="cursor-pointer gap-2"
          >
            <Plus className="size-4" />
            Create Organization
          </DropdownMenuItem>
        )}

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
          <LogOut className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
