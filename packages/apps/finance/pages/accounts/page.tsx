import { Landmark, Pencil, Plus, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  CardContent,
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
import { fetchFinanceMeta } from "../../lib/financeData";
import {
  FINANCE_ACCOUNT_TYPE_META,
  formatMoney,
  type FinanceAccountRow,
} from "../../lib/financeUtils";
import { financePermission } from "../../permission";

export default function FinanceAccountsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canManage = financePermission.has("accounts");
  const canDelete = financePermission.has("delete");

  const metaState = useSync(() => fetchFinanceMeta(orgId), [orgId]);
  const accounts = metaState.data?.accounts ?? [];
  const totalBalance = accounts
    .filter((a) => a.status === "active")
    .reduce((sum, a) => sum + a.currentBalance, 0);

  if (!workspace) return null;

  const openAccountDrawer = (account: FinanceAccountRow | null) => {
    Drawer.open(
      "finance:account",
      { account },
      {
        title: account ? `Edit ${account.name}` : "New Account",
        onSuccess: () => void metaState.reload(),
      },
    );
  };

  const handleDelete = async (acc: FinanceAccountRow) => {
    await Confirm.danger({
      title: `Delete ${acc.name}?`,
      description:
        "All transactions associated with this account will be deleted.",
      onConfirm: async () => {
        await FinanceAccountModel.delete({ where: { id: acc.id } });
        toast.add({ title: `${acc.name} deleted.`, type: "success" });
        await metaState.reload();
      },
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Accounts"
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Landmark />
            </EmptyMedia>
            <EmptyTitle>No accounts yet</EmptyTitle>
            <EmptyDescription>
              Create cash drawers, bank accounts, or MFS wallets to track
              balances.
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => {
            const typeMeta = FINANCE_ACCOUNT_TYPE_META[acc.type];
            return (
              <Card key={acc.id} className="py-0">
                <CardContent className="flex flex-col justify-between gap-4 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-semibold">
                          {acc.name}
                        </h3>
                        {acc.isDefault && (
                          <Badge variant="secondary" className="text-[10px]">
                            Default
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {typeMeta.label}
                        {acc.accountNumber ? ` · ${acc.accountNumber}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {canManage && (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => openAccountDrawer(acc)}
                          aria-label={`Edit ${acc.name}`}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => void handleDelete(acc)}
                          aria-label={`Delete ${acc.name}`}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="font-mono text-2xl font-bold tracking-tight">
                      {formatMoney(acc.currentBalance, currency)}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Opening: {formatMoney(acc.openingBalance, currency)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
