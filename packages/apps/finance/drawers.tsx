import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Upload, Wallet } from "lucide-react";
import { useSync } from "xansync";
import { Auth, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Alert,
  AlertDescription,
  Button,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
  toast,
} from "xanos/ui";
import type {
  FinanceAccountType,
  FinanceCategoryType,
  FinanceTransactionType,
} from "./db";
import {
  FINANCE_CATEGORY_ICONS,
} from "./lib/categoryIcons";
import {
  createFinanceTransaction,
  EMPTY_FINANCE_META,
  fetchFinanceMeta,
  saveFinanceAccount,
  saveFinanceCategory,
} from "./lib/financeData";
import {
  FINANCE_ACCOUNT_TYPE_META,
  toYmd,
  type FinanceAccountRow,
  type FinanceCategoryRow,
  type FinanceTransactionRow,
} from "./lib/financeUtils";

export type TransactionDrawerProps = {
  type?: FinanceTransactionType;
  branchId?: number;
  accountId?: number;
};

function TransactionDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<TransactionDrawerProps, FinanceTransactionRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const metaState = useSync(() => fetchFinanceMeta(orgId), [orgId]);
  const meta = metaState.data ?? EMPTY_FINANCE_META;
  const activeAccounts = meta.accounts.filter((a) => a.status === "active");

  const [type, setType] = useState<FinanceTransactionType>(
    props.type ?? "expense",
  );
  const [branchId, setBranchId] = useState<string>(
    String(props.branchId || workspace?.branch.id || ""),
  );
  const [accountId, setAccountId] = useState<string>(
    props.accountId ? String(props.accountId) : "",
  );
  const [toAccountId, setToAccountId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(toYmd(new Date()));
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId && activeAccounts.length > 0) {
      const def = activeAccounts.find((a) => a.isDefault) ?? activeAccounts[0]!;
      setAccountId(String(def.id));
    }
  }, [accountId, activeAccounts]);

  const filteredCategories = meta.categories.filter(
    (c) => c.status === "active" && c.type === type,
  );

  if (!workspace || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError("Please enter a valid amount greater than 0.");
      return;
    }
    if (!accountId) {
      setError("Please select an account.");
      return;
    }
    if (type === "transfer" && (!toAccountId || toAccountId === accountId)) {
      setError("Please select a different destination account.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await createFinanceTransaction({
        orgId,
        branchId: Number(branchId) || workspace.branch.id,
        accountId: Number(accountId),
        toAccountId: type === "transfer" ? Number(toAccountId) : null,
        categoryId:
          type !== "transfer" && categoryId ? Number(categoryId) : null,
        type,
        amount: numAmount,
        reference: reference.trim() || null,
        note: note.trim() || null,
        occurredAt: `${date} 12:00:00`,
        userId: user.id,
      });
      toast.add({
        title:
          type === "expense"
            ? "Expense recorded."
            : type === "income"
              ? "Income recorded."
              : "Transfer completed.",
        type: "success",
      });
      success(saved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save transaction.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-3 gap-1 rounded-lg border bg-muted/40 p-1">
            {(["expense", "income", "transfer"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  setCategoryId("");
                }}
                className={`rounded-md py-1.5 text-xs font-medium capitalize transition-colors ${
                  type === t
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fin-amount">Amount ({workspace.org.currency})</Label>
              <Input
                id="fin-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fin-date">Date</Label>
              <Input
                id="fin-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>{type === "transfer" ? "From Account" : "Account"}</Label>
            <Select
              value={accountId}
              onValueChange={(v) => setAccountId(v ?? "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {activeAccounts.find((a) => String(a.id) === accountId)
                    ?.name ?? "Select account"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {activeAccounts.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.name} ({FINANCE_ACCOUNT_TYPE_META[a.type].label})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {type === "transfer" ? (
            <div className="flex flex-col gap-1.5">
              <Label>To Account</Label>
              <Select
                value={toAccountId}
                onValueChange={(v) => setToAccountId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {activeAccounts.find((a) => String(a.id) === toAccountId)
                      ?.name ?? "Select destination account"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeAccounts
                    .filter((a) => String(a.id) !== accountId)
                    .map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.name} ({FINANCE_ACCOUNT_TYPE_META[a.type].label})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <Label>Category</Label>
              <Select
                value={categoryId}
                onValueChange={(v) => setCategoryId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {filteredCategories.find((c) => String(c.id) === categoryId)
                      ?.name ?? "Uncategorized"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Uncategorized</SelectItem>
                  {filteredCategories.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {workspace.org.isOwner && workspace.branches.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <Label>Branch</Label>
              <Select
                value={branchId}
                onValueChange={(v) => setBranchId(v ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {workspace.branches.find((b) => String(b.id) === branchId)
                      ?.name ?? workspace.branch.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {workspace.branches.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-ref">Reference (optional)</Label>
            <Input
              id="fin-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. Receipt #, Invoice #"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-note">Note (optional)</Label>
            <Textarea
              id="fin-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add description or details..."
            />
          </div>
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {type === "expense"
            ? "Save Expense"
            : type === "income"
              ? "Save Income"
              : "Transfer"}
        </Button>
      </div>
    </form>
  );
}

export type AccountDrawerProps = {
  account?: FinanceAccountRow | null;
};

function AccountDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<AccountDrawerProps, FinanceAccountRow>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.account ?? null;

  const [name, setName] = useState(existing?.name ?? "");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(
    existing?.logo ?? null,
  );
  const [removeLogo, setRemoveLogo] = useState(false);
  const [type, setType] = useState<FinanceAccountType>(existing?.type ?? "cash");
  const [accountNumber, setAccountNumber] = useState(
    existing?.accountNumber ?? "",
  );
  const [openingBalance, setOpeningBalance] = useState(
    String(existing?.openingBalance ?? 0),
  );
  const [isDefault, setIsDefault] = useState(existing?.isDefault ?? false);
  const [note, setNote] = useState(existing?.note ?? "");
  const [status, setStatus] = useState<"active" | "inactive">(
    existing?.status ?? "active",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Account name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await saveFinanceAccount({
        id: existing?.id,
        orgId: workspace.org.id,
        name: name.trim(),
        type,
        accountNumber: accountNumber.trim() || null,
        openingBalance: Number(openingBalance) || 0,
        isDefault,
        note: note.trim() || null,
        status,
        logo: logoFile,
        removeLogo,
      });
      toast.add({
        title: existing ? `${saved.name} updated.` : `${saved.name} created.`,
        type: "success",
      });
      success(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save account.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Account Logo Upload (Native Xansql) */}
          <div className="flex items-center gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/50">
              {logoPreview ? (
                <img
                  src={logoPreview}
                  alt={name || "Account logo"}
                  className="size-full object-cover"
                />
              ) : (
                <Wallet className="size-5 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-3 text-xs font-medium shadow-xs transition-colors hover:border-foreground/25">
                  <Upload className="size-3.5" />
                  Upload logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      if (file.size > 2 * 1024 * 1024) {
                        setError("Logo image must be 2 MB or smaller.");
                        return;
                      }
                      setError(null);
                      setLogoFile(file);
                      setRemoveLogo(false);
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          setLogoPreview(reader.result);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {logoPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      setLogoFile(null);
                      setLogoPreview(null);
                      setRemoveLogo(true);
                    }}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Optional logo shown on the bank card (PNG, JPG, WebP, SVG).
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="acc-name">Account Name</Label>
            <Input
              id="acc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cash Drawer, bKash Merchant, City Bank"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Select
                value={type}
                onValueChange={(v) =>
                  setType((v as FinanceAccountType) || "cash")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {FINANCE_ACCOUNT_TYPE_META[type].label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank">Bank</SelectItem>
                  <SelectItem value="mfs">MFS (bKash/Nagad)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(v) =>
                  setStatus(v === "inactive" ? "inactive" : "active")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {status === "inactive" ? "Inactive" : "Active"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="acc-number">Account / Number (optional)</Label>
            <Input
              id="acc-number"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="e.g. 017XXXXXXXX or A/C number"
            />
          </div>

          {!existing && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="acc-open">
                Opening Balance ({workspace.org.currency})
              </Label>
              <Input
                id="acc-open"
                type="number"
                step="0.01"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
              />
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5">
            <div>
              <p className="text-xs font-medium">Default Account</p>
              <p className="text-[11px] text-muted-foreground">
                Pre-select when recording new transactions.
              </p>
            </div>
            <Switch checked={isDefault} onCheckedChange={setIsDefault} />
          </label>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="acc-note">Note (optional)</Label>
            <Textarea
              id="acc-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional account notes..."
            />
          </div>
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Create Account"}
        </Button>
      </div>
    </form>
  );
}

export type CategoryDrawerProps = {
  category?: FinanceCategoryRow | null;
  defaultType?: FinanceCategoryType;
};

function FinanceCategoryDrawerContent({
  props,
  close,
  success,
}: AppDrawerComponentProps<CategoryDrawerProps, FinanceCategoryRow>) {
  const workspace = useUserBranchWorkspace();
  const existing = props.category ?? null;

  const [name, setName] = useState(existing?.name ?? "");
  const [type, setType] = useState<FinanceCategoryType>(
    existing?.type ?? props.defaultType ?? "expense",
  );
  const [color, setColor] = useState(
    existing?.color ?? (type === "income" ? "#10b981" : "#f43f5e"),
  );
  const [icon, setIcon] = useState(existing?.icon ?? "tag");
  const [status, setStatus] = useState<"active" | "inactive">(
    existing?.status ?? "active",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!workspace) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Category name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const saved = await saveFinanceCategory({
        id: existing?.id,
        orgId: workspace.org.id,
        name: name.trim(),
        type,
        color,
        icon,
        status,
      });
      toast.add({
        title: existing ? `${saved.name} updated.` : `${saved.name} created.`,
        type: "success",
      });
      success(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save category.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fcat-name">Category Name</Label>
            <Input
              id="fcat-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Shop Rent, Facebook Ads"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Select
                value={type}
                onValueChange={(v) => {
                  const next = v === "income" ? "income" : "expense";
                  setType(next);
                  if (!existing) {
                    setColor(next === "income" ? "#10b981" : "#f43f5e");
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {type === "income" ? "Income" : "Expense"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Expense</SelectItem>
                  <SelectItem value="income">Income</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(v) =>
                  setStatus(v === "inactive" ? "inactive" : "active")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {status === "inactive" ? "Inactive" : "Active"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fcat-color">Color</Label>
            <div className="flex items-center gap-2">
              <input
                id="fcat-color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-9 w-12 cursor-pointer rounded border bg-background p-0.5"
              />
              <Input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="font-mono text-xs"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Icon</Label>
            <div className="grid grid-cols-8 gap-1.5">
              {FINANCE_CATEGORY_ICONS.map(({ key, label, icon: IconComp }) => {
                const active = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={label}
                    aria-label={label}
                    onClick={() => setIcon(key)}
                    className={`flex size-9 items-center justify-center rounded-lg border transition-colors ${
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <IconComp
                      className="size-4"
                      style={active ? { color } : undefined}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
          {existing ? "Save Changes" : "Create Category"}
        </Button>
      </div>
    </form>
  );
}

export const financeDrawers: Record<string, AppDrawerConfig<any, any>> = {
  transaction: {
    title: "Record Transaction",
    description: "Add an expense, income entry, or account transfer.",
    size: "md",
    permission: "create",
    component: TransactionDrawerContent,
  },
  account: {
    title: "Finance Account",
    description: "Manage cash, bank, and MFS accounts.",
    size: "md",
    permission: "accounts",
    component: AccountDrawerContent,
  },
  category: {
    title: "Finance Category",
    description: "Organize income and expense categories.",
    size: "md",
    permission: "edit",
    component: FinanceCategoryDrawerContent,
  },
};
