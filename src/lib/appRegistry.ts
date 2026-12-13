import { appconfigs } from "xanix";
import type { Icon } from "@phosphor-icons/react";
import {
  AddressBook,
  Bank,
  Barcode,
  Briefcase,
  Buildings,
  CalendarCheck,
  ChartBar,
  ClipboardText,
  CreditCard,
  Cube,
  Factory,
  FileText,
  ForkKnife,
  GearSix,
  Handshake,
  Kanban,
  Package,
  Path,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  SquaresFour,
  Stack,
  Ticket,
  Truck,
  UserCheck,
  Users,
} from "@phosphor-icons/react";
import type { AppAudience, AppConfig } from "./permissions";

const ICON_MAP: Record<string, Icon> = {
  BarChart3: ChartBar,
  ChartBar,
  Boxes: Cube,
  Cube,
  Briefcase,
  Building2: Buildings,
  Buildings,
  CalendarClock: CalendarCheck,
  CalendarCheck,
  ClipboardList: ClipboardText,
  ClipboardText,
  Contact: AddressBook,
  AddressBook,
  CreditCard,
  Factory,
  FileText,
  FolderKanban: Kanban,
  Kanban,
  Handshake,
  Landmark: Bank,
  Bank,
  LayoutDashboard: SquaresFour,
  SquaresFour,
  Layers: Stack,
  Stack,
  Package,
  Receipt,
  Route: Path,
  Path,
  ScanBarcode: Barcode,
  Barcode,
  Settings: GearSix,
  GearSix,
  ShieldCheck,
  ShoppingBag,
  TicketPercent: Ticket,
  Ticket,
  Truck,
  UserCheck,
  Users,
  UtensilsCrossed: ForkKnife,
  ForkKnife,
};

export function resolveAppIcon(iconName?: string): Icon {
  if (!iconName) return Stack;
  return ICON_MAP[iconName] ?? Stack;
}

export type RegisteredAppEntry = AppConfig & {
  href: string;
};

export function getRegisteredApps(audience?: AppAudience): RegisteredAppEntry[] {
  const entries: RegisteredAppEntry[] = [];

  for (const [routePath, rawConfig] of Object.entries(appconfigs ?? {})) {
    if (!rawConfig || typeof rawConfig !== "object") continue;
    const cfg = rawConfig as Partial<AppConfig>;
    if (!cfg.id || !cfg.name || !cfg.audience) continue;
    if (audience && cfg.audience !== audience) continue;

    entries.push({
      id: cfg.id,
      name: cfg.name,
      description: cfg.description ?? "",
      icon: cfg.icon ?? "Layers",
      audience: cfg.audience,
      requiredPermission: cfg.requiredPermission ?? `${cfg.id}:view`,
      permissions: cfg.permissions ?? [],
      order: cfg.order ?? 100,
      href: routePath.startsWith("/") ? routePath : `/${routePath}`,
    });
  }

  return entries.sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
}
