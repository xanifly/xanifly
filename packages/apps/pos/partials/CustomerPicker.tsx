import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search, User, X } from "lucide-react";
import { Drawer } from "xanos";
import {
  Badge,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
} from "xanos/ui";
import { formatMoney, type PosCustomerOption } from "../lib/posUtils";

export function CustomerPicker({
  customers,
  value,
  currency,
  orgId,
  onChange,
  onCustomerCreated,
}: {
  customers: readonly PosCustomerOption[];
  value: string;
  currency: string;
  orgId?: number;
  branchId?: number;
  userId?: number;
  onChange: (value: string) => void;
  onCustomerCreated?: (customer: PosCustomerOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const openCreateCustomerDrawer = () => {
    setOpen(false);
    Drawer.open(
      "customers:create",
      {},
      {
        title: "New Customer",
        onSuccess: (saved?: any) => {
          const id = Number(saved?.id ?? 0);
          if (!id) return;
          const newCustomer: PosCustomerOption = {
            id,
            name: String(saved?.name ?? "Customer"),
            phone: typeof saved?.phone === "string" ? saved.phone : null,
            code: typeof saved?.code === "string" ? saved.code : null,
            customerType: (saved?.customerType ?? "retail") as PosCustomerOption["customerType"],
            dueBalance: Number(saved?.dueBalance ?? 0),
            creditLimit: Number(saved?.creditLimit ?? 0),
            loyaltyPoints: Number(saved?.loyaltyPoints ?? 0),
            status: (saved?.status === "blocked" ? "blocked" : "active"),
          };
          onCustomerCreated?.(newCustomer);
          onChange(String(id));
        },
      },
    );
  };

  useEffect(() => {
    if (open) {
      setQuery("");
      setHighlightIdx(0);
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open]);

  const selected = useMemo(
    () =>
      value === "walk_in"
        ? null
        : (customers.find((c) => String(c.id) === value) ?? null),
    [customers, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers.slice(0, 40);
    return customers
      .filter((c) => {
        const hay = `${c.name} ${c.phone ?? ""} ${c.code ?? ""}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 40);
  }, [customers, query]);

  const showWalkInOption = !query.trim();
  const options = useMemo(() => {
    const list: Array<{ key: string; customer: PosCustomerOption | null }> = [];
    if (showWalkInOption) {
      list.push({ key: "walk_in", customer: null });
    }
    for (const c of filtered) {
      list.push({ key: String(c.id), customer: c });
    }
    return list;
  }, [showWalkInOption, filtered]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div className="flex items-center gap-1.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <button
              type="button"
              className="flex h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border bg-card px-2.5 text-left text-xs transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            />
          }
        >
          <div className="flex min-w-0 items-center gap-2">
            <User className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium text-foreground">
              {selected ? selected.name : "Walk-in Customer"}
            </span>
            {selected && selected.dueBalance > 0 && (
              <span className="shrink-0 font-mono text-[10px] font-medium text-destructive">
                Due {formatMoney(selected.dueBalance, currency)}
              </span>
            )}
          </div>
          <ChevronDown
            className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        </PopoverTrigger>

        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-[var(--anchor-width)] min-w-[290px] max-w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0"
        >
          <div className="border-b p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setHighlightIdx((i) =>
                      options.length === 0 ? 0 : (i + 1) % options.length,
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setHighlightIdx((i) =>
                      options.length === 0
                        ? 0
                        : (i - 1 + options.length) % options.length,
                    );
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    const chosen = options[highlightIdx] ?? options[0];
                    if (chosen) pick(chosen.key);
                  } else if (e.key === "Escape") {
                    setOpen(false);
                  }
                }}
                placeholder="Search name, phone, or code..."
                className="h-8 border-0 bg-muted/40 pr-7 pl-8 text-xs shadow-none focus-visible:ring-1"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          </div>

          <ScrollArea className="h-64">
            {options.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                No customer matched &quot;{query.trim()}&quot;
              </div>
            ) : (
              <div className="flex flex-col p-1">
                {options.map((opt, idx) => {
                  const isHighlighted = idx === highlightIdx;
                  if (!opt.customer) {
                    return (
                      <button
                        key="walk_in"
                        type="button"
                        onMouseEnter={() => setHighlightIdx(idx)}
                        onClick={() => pick("walk_in")}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                          isHighlighted ? "bg-muted" : "hover:bg-muted/60"
                        }`}
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <User className="size-3.5 text-muted-foreground" />
                          Walk-in Customer
                        </span>
                        {value === "walk_in" && (
                          <Check className="size-3.5 text-primary" />
                        )}
                      </button>
                    );
                  }

                  const c = opt.customer;
                  const isSelected = String(c.id) === value;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => pick(String(c.id))}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                        isHighlighted ? "bg-muted" : "hover:bg-muted/60"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-medium text-foreground">
                            {c.name}
                          </span>
                          {c.customerType !== "retail" && (
                            <Badge
                              variant={
                                c.customerType === "vip" ? "default" : "outline"
                              }
                              className="h-4 px-1 text-[9px] uppercase"
                            >
                              {c.customerType}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                          <span>{c.phone || c.code || "No phone"}</span>
                          {c.dueBalance > 0 && (
                            <span className="text-destructive">
                              Due {formatMoney(c.dueBalance, currency)}
                            </span>
                          )}
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="size-3.5 shrink-0 text-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </PopoverContent>
      </Popover>

      {orgId ? (
        <button
          type="button"
          title="Add customer"
          aria-label="Add customer"
          onClick={openCreateCustomerDrawer}
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Plus className="size-4" />
        </button>
      ) : null}

      {selected && (
        <button
          type="button"
          title="Reset to Walk-in Customer"
          aria-label="Clear selected customer"
          onClick={() => onChange("walk_in")}
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
