import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Loader2,
  Receipt,
  Wallet,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { xv } from "xanv";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Auth } from "@/auth/session";
import { UserRateModel, WalletModel } from "../../../../xansql/main";

const thresholdSchema = xv.object({
  threshold: xv.number().min(0),
});

export default function AccountWalletPage() {
  const user = Auth.data()!;

  const { data, isLoading, reload } = useSync(async () => {
    const [walletRow, userRates, defaultRates] = await Promise.all([
      WalletModel.findOne({ where: { user: user.id } }),
      UserRateModel.find({
        where: { user: user.id },
        order: { id: "asc" },
      }),
      UserRateModel.find({
        where: { user: null },
        order: { id: "asc" },
      }),
    ]);

    const rateByKey = new Map<string, any>();
    for (const r of defaultRates as any[]) {
      rateByKey.set(`${r.type}:${r.model ?? ""}`, { ...r, isOverride: false });
    }
    for (const r of userRates as any[]) {
      rateByKey.set(`${r.type}:${r.model ?? ""}`, { ...r, isOverride: true });
    }

    return {
      wallet: walletRow,
      rates: Array.from(rateByKey.values()),
    };
  }, [user.id]);

  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState("25");
  const [thresholdInput, setThresholdInput] = useState("2");
  const [savingThreshold, setSavingThreshold] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (data?.wallet?.lowBalanceThreshold !== undefined) {
      setThresholdInput(String(data.wallet.lowBalanceThreshold));
    }
  }, [data?.wallet?.lowBalanceThreshold]);

  const handleSaveThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingThreshold(true);
    setError(null);
    setSavedMsg(null);
    try {
      const parsed = thresholdSchema.parse({
        threshold: Number(thresholdInput),
      })!;
      await WalletModel.update({
        where: { user: user.id },
        data: { lowBalanceThreshold: parsed.threshold },
      });
      await reload();
      setSavedMsg("Low-balance alert threshold updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update threshold",
      );
    } finally {
      setSavingThreshold(false);
    }
  };

  const wallet = data?.wallet;
  const rates = data?.rates ?? [];
  const currency = wallet?.currency ?? "USD";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Wallet &amp; Billing
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your prepaid balance, low-balance alerts, and active metered
            rates.
          </p>
        </div>
        <Button type="button" size="sm" onClick={() => setRechargeOpen(true)}>
          <CreditCard data-icon="inline-start" />
          Add Credit
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {savedMsg && (
        <Alert>
          <CheckCircle2 />
          <AlertDescription>{savedMsg}</AlertDescription>
        </Alert>
      )}

      {/* Wallet Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Prepaid Balance</CardDescription>
            <Wallet className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-col gap-1.5">
            {isLoading && !wallet ? (
              <Skeleton className="h-8 w-32" />
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-2xl font-semibold tracking-tight">
                  {currency} {Number(wallet?.balance ?? 0).toFixed(2)}
                </span>
                {wallet && (
                  <Badge
                    variant={
                      wallet.status === "active" ? "secondary" : "destructive"
                    }
                    className="capitalize"
                  >
                    {wallet.status}
                  </Badge>
                )}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Available balance for DB &amp; AI usage
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardDescription>Lifetime Billing</CardDescription>
            <Receipt className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {isLoading && !wallet ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-5 w-28" />
              </div>
            ) : (
              <div className="flex flex-col gap-1 text-sm">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <ArrowDownLeft className="size-3.5 text-emerald-600" />
                    Recharged
                  </span>
                  <span className="font-mono font-medium">
                    {currency} {Number(wallet?.totalRecharged ?? 0).toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <ArrowUpRight className="size-3.5 text-muted-foreground" />
                    Spent
                  </span>
                  <span className="font-mono font-medium">
                    {currency} {Number(wallet?.totalSpent ?? 0).toFixed(4)}
                  </span>
                </div>
              </div>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="justify-start px-0 text-xs text-muted-foreground"
              onClick={() => navigate("/account/transactions")}
            >
              View transactions →
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <form onSubmit={handleSaveThreshold}>
            <CardHeader className="pb-2">
              <CardDescription>Low Balance Alert</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="0"
                  step="0.5"
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="h-8"
                />
                <Button type="submit" size="sm" disabled={savingThreshold}>
                  {savingThreshold ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    "Save"
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Notify when balance falls below this amount.
              </p>
            </CardContent>
          </form>
        </Card>
      </div>

      {/* Pricing & Active Rates */}
      <Card className="shadow-none">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2">
              <Receipt className="size-4 text-muted-foreground" />
              Pay-As-You-Go Rates
            </CardTitle>
            <CardDescription>
              Active metered pricing applied to your account every 15 minutes.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate("/account/usage")}
          >
            View Usage
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((idx) => (
                <Skeleton key={idx} className="h-10 w-full rounded-md" />
              ))}
            </div>
          ) : rates.length === 0 ? (
            <Empty className="border py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Receipt />
                </EmptyMedia>
                <EmptyTitle>No rate rules configured</EmptyTitle>
                <EmptyDescription>
                  Metered DB &amp; AI pricing rules will appear here once set by
                  platform admin.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Unit Size</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead className="text-right">Tier</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rates.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.label}
                      {r.model ? (
                        <span className="ml-1.5 font-mono text-xs text-muted-foreground">
                          ({r.model})
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase">
                        {r.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-muted-foreground">
                      {Number(r.unitSize ?? 1).toLocaleString()} {r.unitName}
                    </TableCell>
                    <TableCell className="font-mono">
                      ${Number(r.unitPrice ?? 0).toFixed(4)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={r.isOverride ? "secondary" : "outline"}>
                        {r.isOverride ? "Custom" : "Standard"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={rechargeOpen} onOpenChange={setRechargeOpen}>
        <DialogContent className="sm:max-w-sm shadow-none">
          <DialogHeader>
            <DialogTitle>Recharge Wallet</DialogTitle>
            <DialogDescription>
              Payment gateway checkout can be connected to credit your prepaid
              balance.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2">
              {["10", "25", "50"].map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  variant={rechargeAmount === preset ? "default" : "outline"}
                  size="sm"
                  onClick={() => setRechargeAmount(preset)}
                >
                  ${preset}
                </Button>
              ))}
            </div>
            <Input
              type="number"
              min="1"
              step="1"
              value={rechargeAmount}
              onChange={(e) => setRechargeAmount(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRechargeOpen(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              onClick={() => {
                setRechargeOpen(false);
                setSavedMsg(
                  `Checkout flow ready for $${rechargeAmount} top-up once payment gateway keys are connected.`,
                );
              }}
            >
              Continue (${rechargeAmount})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
