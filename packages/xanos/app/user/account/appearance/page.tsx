import { useEffect, useState } from "react";
import { Check, Monitor, Moon, Palette, Sun } from "lucide-react";
import { cn } from "cn";
import { ACTIVE_CARD_RING_CLASS } from "@/lib/utils";
import { SectionPageHeader } from "@/components/layout/SectionSidebarLayout";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type ThemeMode = "light" | "dark" | "system";
const THEME_STORAGE_KEY = "xanifly-theme";

function applyThemeMode(mode: ThemeMode) {
  if (typeof window === "undefined") return;
  if (mode === "system") {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    document.documentElement.classList.toggle("dark", prefersDark);
  } else {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    document.documentElement.classList.toggle("dark", mode === "dark");
  }
}

export default function AccountAppearancePage() {
  const [theme, setTheme] = useState<ThemeMode>("system");
  const [density, setDensity] = useState<"comfortable" | "compact">(
    "comfortable",
  );

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    setTheme(saved === "light" || saved === "dark" ? saved : "system");
  }, []);

  const handleSelectTheme = (next: ThemeMode) => {
    setTheme(next);
    applyThemeMode(next);
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title="Appearance"
        titleClassName="text-2xl font-semibold tracking-tight"
        description="Customize how Xanifly looks and feels on this device."
      />

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="size-4 text-muted-foreground" />
            Interface Theme
          </CardTitle>
          <CardDescription>
            Choose your preferred color mode. Applied immediately across your
            account and workspaces.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                id: "light" as const,
                label: "Light",
                icon: Sun,
                bgClass: "bg-zinc-100",
                cardClass: "bg-white border-zinc-200",
                barClass: "bg-zinc-200",
              },
              {
                id: "dark" as const,
                label: "Dark",
                icon: Moon,
                bgClass: "bg-zinc-950",
                cardClass: "bg-zinc-900 border-zinc-800",
                barClass: "bg-zinc-700",
              },
              {
                id: "system" as const,
                label: "System",
                icon: Monitor,
                bgClass: "bg-gradient-to-r from-zinc-100 to-zinc-900",
                cardClass: "bg-zinc-500/20 border-border",
                barClass: "bg-muted-foreground/40",
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const selected = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectTheme(opt.id)}
                  className={cn(
                    "flex flex-col gap-2.5 rounded-lg border bg-card p-3 text-left transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    selected
                      ? ACTIVE_CARD_RING_CLASS
                      : "border-border hover:border-foreground/25",
                  )}
                >
                  <div
                    className={cn(
                      "flex h-16 w-full flex-col justify-between rounded-md border p-2",
                      opt.bgClass,
                    )}
                  >
                    <div
                      className={cn("h-2 w-1/2 rounded-sm", opt.barClass)}
                    />
                    <div
                      className={cn(
                        "mt-1.5 flex flex-1 items-center gap-1.5 rounded-sm border p-1.5",
                        opt.cardClass,
                      )}
                    >
                      <div
                        className={cn("size-2.5 rounded-full", opt.barClass)}
                      />
                      <div
                        className={cn("h-1.5 flex-1 rounded-sm", opt.barClass)}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                      <Icon className="size-3.5 text-muted-foreground" />
                      {opt.label}
                    </span>
                    {selected && <Check className="size-4 text-primary" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">Interface density</span>
              <span className="text-xs text-muted-foreground">
                Control table row padding and workspace spacing.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {(["comfortable", "compact"] as const).map((mode) => (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={density === mode ? "secondary" : "ghost"}
                  onClick={() => setDensity(mode)}
                  className="capitalize"
                >
                  {mode}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
