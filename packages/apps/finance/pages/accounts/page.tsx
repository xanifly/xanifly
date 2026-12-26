import {
  Banknote,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Skeleton,
  toast,
} from "xanos/ui";
import { FinanceAccountModel } from "../../db";
import {
  fetchAccountBalanceHistory,
  fetchFinanceMeta,
} from "../../lib/financeData";
import {
  FINANCE_ACCOUNT_TYPE_META,
  formatMoney,
  type FinanceAccountRow,
} from "../../lib/financeUtils";
import { financePermission } from "../../permission";

type CardTheme = {
  gradient: string;
  label: string;
  Icon: typeof Landmark;
  glow: string;
};

function getBankCardTheme(acc: FinanceAccountRow): CardTheme {
  const n = acc.name.toLowerCase();
  if (n.includes("bkash")) {
    return {
      gradient: "from-[#E2136E] via-[#B80F59] to-[#6E0835]",
      label: "bKash",
      Icon: Wallet,
      glow: "rgba(255,255,255,0.20)",
    };
  }
  if (n.includes("nagad")) {
    return {
      gradient: "from-[#F26522] via-[#CC4A10] to-[#7A2A06]",
      label: "Nagad",
      Icon: Wallet,
      glow: "rgba(255,235,190,0.22)",
    };
  }
  if (n.includes("rocket")) {
    return {
      gradient: "from-[#8E24AA] via-[#6A1B9A] to-[#3B0F5C]",
      label: "Rocket",
      Icon: Wallet,
      glow: "rgba(255,255,255,0.18)",
    };
  }
  if (n.includes("card") || n.includes("visa") || n.includes("master")) {
    return {
      gradient: "from-[#312E81] via-[#1E1B4B] to-[#0F172A]",
      label: "Card",
      Icon: CreditCard,
      glow: "rgba(129,140,248,0.28)",
    };
  }
  if (acc.type === "cash") {
    return {
      gradient: "from-[#0F766E] via-[#0B5A54] to-[#063632]",
      label: "Cash",
      Icon: Banknote,
      glow: "rgba(94,234,212,0.22)",
    };
  }
  if (acc.type === "mfs") {
    return {
      gradient: "from-[#BE185D] via-[#831843] to-[#4C0519]",
      label: "MFS Wallet",
      Icon: Wallet,
      glow: "rgba(249,168,212,0.22)",
    };
  }
  return {
    gradient: "from-[#1E293B] via-[#0F172A] to-[#020617]",
    label: "Bank",
    Icon: Landmark,
    glow: "rgba(148,163,184,0.22)",
  };
}

function formatCardNumber(raw: string | null): string {
  const clean = (raw ?? "").trim();
  if (!clean) return "•••• •••• ••••";
  if (clean.length <= 8) return clean;
  return clean.replace(/(.{4})/g, "$1 ").trim();
}

function BalanceSparkline({
  points,
  id,
}: {
  points: number[];
  id: number;
}) {
  const data = points.length >= 2 ? points : [0, 0];
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min;
  const width = 320;
  const height = 110;
  const topPad = 14;
  const bottomPad = 10;
  const plotH = height - topPad - bottomPad;

  const coords = data.map((val, i) => {
    const x = (i / (data.length - 1)) * width;
    const norm = range > 0 ? (val - min) / range : 0.45;
    const y = topPad + (1 - norm) * plotH;
    return { x, y };
  });

  const first = coords[0];
  if (!first) return null;

  // Smooth cubic bezier path through data points
  let linePath = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    if (!prev || !curr) continue;
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    linePath += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const gradId = `acc-spark-${id}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] w-full opacity-40 transition-opacity duration-200 group-hover:opacity-55"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.38)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export default function FinanceAccountsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canManage = financePermission.has("accounts");
  const canDelete = financePermission.has("delete");

  const metaState = useSync(async () => {
    const meta = await fetchFinanceMeta(orgId);
    const history = await fetchAccountBalanceHistory(orgId, meta.accounts, 14);
    return { ...meta, history };
  }, [orgId]);

  const accounts = metaState.data?.accounts ?? [];
  const historyMap = metaState.data?.history ?? {};
  const totalBalance = accounts
    .filter((a) => a.status === "active")
    .reduce((sum, a) => sum + a.currentBalance, 0);

  if (!workspace) return null;

  const reloadAll = async () => {
    await metaState.reload();
  };

  const openAccountDrawer = (account: FinanceAccountRow | null) => {
    Drawer.open(
      "finance:account",
      { account },
      {
        title: account ? `Edit ${account.name}` : "New Payment Account",
        onSuccess: () => void reloadAll(),
      },
    );
  };

  const handleDelete = async (acc: FinanceAccountRow) => {
    if (acc.isDefault) {
      toast.add({
        title: `Cannot delete ${acc.name}`,
        description:
          "Default account cannot be deleted. Set another account as default first.",
        type: "error",
      });
      return;
    }
    if (Math.abs(acc.currentBalance) > 0.009) {
      toast.add({
        title: `Cannot delete ${acc.name}`,
        description:
          "Balance must be 0 before deleting this account. Transfer or withdraw the remaining amount first.",
        type: "error",
      });
      return;
    }
    await Confirm.danger({
      title: `Delete ${acc.name}?`,
      description:
        "All transactions associated with this account will be deleted.",
      onConfirm: async () => {
        await FinanceAccountModel.delete({ where: { id: acc.id } });
        toast.add({ title: `${acc.name} deleted.`, type: "success" });
        await reloadAll();
      },
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Accounts & Payment Methods"
        description={`Combined active balance: ${formatMoney(totalBalance, currency)}`}
        actions={
          canManage && (
            <Button size="sm" onClick={() => openAccountDrawer(null)}>
              <Plus className="mr-1.5 size-4" />
              New Account
            </Button>
          )
        }
      />

      {metaState.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[180px] rounded-2xl" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Landmark />
            </EmptyMedia>
            <EmptyTitle>No payment accounts yet</EmptyTitle>
            <EmptyDescription>
              Add cash drawers, bank accounts, or mobile wallets (bKash/Nagad)
              to track incoming and outgoing money across all apps.
            </EmptyDescription>
          </EmptyHeader>
          {canManage && (
            <EmptyContent>
              <Button size="sm" onClick={() => openAccountDrawer(null)}>
                <Plus className="mr-1.5 size-4" />
                New Account
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {accounts.map((acc) => {
            const theme = getBankCardTheme(acc);
            const BrandIcon = theme.Icon;
            const typeMeta = FINANCE_ACCOUNT_TYPE_META[acc.type];

            return (
              <div
                key={acc.id}
                className={`group relative flex min-h-[180px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-lg transition-transform duration-200 hover:-translate-y-0.5 ${theme.gradient}`}
              >
                {/* Decorative radial sheen & subtle bank-card rings */}
                <div
                  className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full blur-2xl"
                  style={{ background: theme.glow }}
                />
                <div className="pointer-events-none absolute -bottom-16 -right-8 size-44 rounded-full border border-white/10" />
                <div className="pointer-events-none absolute -bottom-24 -right-2 size-56 rounded-full border border-white/10" />

                {/* Subtle balance trend line graph behind card text */}
                <BalanceSparkline
                  id={acc.id}
                  points={historyMap[acc.id] ?? [acc.currentBalance, acc.currentBalance]}
                />

                {/* Top row: Default / Inactive pill | Right Logo */}
                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                      {acc.isDefault
                        ? "Default"
                        : acc.status === "inactive"
                          ? "Inactive"
                          : typeMeta.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(canManage || canDelete) && (
                      <div className="mr-1 flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openAccountDrawer(acc)}
                            aria-label={`Edit ${acc.name}`}
                            className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                        )}
                        {canDelete && !acc.isDefault && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(acc)}
                            aria-label={`Delete ${acc.name}`}
                            className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-rose-500/80"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                    <div
                      className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl"
                      title={typeMeta.label}
                    >
                      {acc.logo ? (
                        <img
                          src={acc.logo}
                          alt={acc.name}
                          className="size-full object-contain"
                        />
                      ) : (
                        <BrandIcon className="size-6 text-white/95" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Middle: Balance */}
                <div className="relative my-4">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-white/70">
                    Current Balance
                  </div>
                  <div className="mt-1 font-mono text-[26px] font-bold leading-none tracking-tight tabular-nums text-white">
                    {formatMoney(acc.currentBalance, currency)}
                  </div>
                </div>

                {/* Bottom: Account Name & Card Number */}
                <div className="relative flex items-end justify-between gap-2 text-xs text-white/90">
                  <span className="truncate text-sm font-semibold">
                    {acc.name}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] tracking-widest text-white/75">
                    {formatCardNumber(acc.accountNumber)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
