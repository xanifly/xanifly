import {
  Briefcase,
  CreditCard,
  Gift,
  Home,
  Megaphone,
  Package,
  Repeat,
  ShoppingBag,
  Tag,
  TrendingUp,
  Truck,
  Users,
  Utensils,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

export const FINANCE_CATEGORY_ICONS: {
  key: string;
  label: string;
  icon: LucideIcon;
}[] = [
  { key: "tag", label: "Tag", icon: Tag },
  { key: "home", label: "Rent", icon: Home },
  { key: "users", label: "Salary", icon: Users },
  { key: "zap", label: "Utilities", icon: Zap },
  { key: "megaphone", label: "Marketing", icon: Megaphone },
  { key: "truck", label: "Courier", icon: Truck },
  { key: "package", label: "Packaging", icon: Package },
  { key: "briefcase", label: "Office", icon: Briefcase },
  { key: "shopping-bag", label: "Shopping", icon: ShoppingBag },
  { key: "wallet", label: "Wallet", icon: Wallet },
  { key: "trending-up", label: "Growth", icon: TrendingUp },
  { key: "credit-card", label: "Card", icon: CreditCard },
  { key: "gift", label: "Gift", icon: Gift },
  { key: "utensils", label: "Food", icon: Utensils },
  { key: "wrench", label: "Maintenance", icon: Wrench },
  { key: "repeat", label: "Repeat", icon: Repeat },
];

const ICON_MAP = new Map(FINANCE_CATEGORY_ICONS.map((i) => [i.key, i.icon]));

export function getFinanceCategoryIcon(key?: string | null): LucideIcon {
  return (key && ICON_MAP.get(key)) || Tag;
}
