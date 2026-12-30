import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ListTodo,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer, extractRelationId } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  SectionPageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
  type ColumnDef,
} from "xanos/ui";
import { CustomerModel } from "@xanos/customers/db";
import { SupplierModel } from "@xanos/suppliers/db";
import {
  WarrantyClaimModel,
  type WarrantyDirection,
  type WarrantyStatus,
} from "../db";
import {
  WARRANTY_DIRECTION_META,
  WARRANTY_STATUS_META,
  diffDaysFromToday,
  formatShortDate,
  getTodayYmd,
  isWarrantyClosed,
  isWarrantyOverdue,
} from "../lib/warrantyUtils";
import { warrantyPermission } from "../permission";

export type WarrantyViewMode = "all" | "suppliers" | "overdue";

interface WarrantyListViewProps {
  mode: WarrantyViewMode;
  title: string;
  description: string;
}

export function WarrantyListView({
  mode,
  title,
  description,
}: WarrantyListViewProps) {
  const workspace = useUserBranchWorkspace();
  const canManage = warrantyPermission.has("manage");
  const canDelete = warrantyPermission.has("delete");
  const hasTasksApp = Boolean(workspace?.org.installedApps.includes("tasks"));

  const [search, setSearch] = useState("");
  const [directionFilter, setDirectionFilter] = useState<
    "all" | WarrantyDirection
  >(mode === "suppliers" ? "supplier_send" : "all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "closed">(
    mode === "overdue" ? "active" : "all",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [refreshKey, setRefreshKey] = useState(0);

  const reload = () => setRefreshKey((k) => k + 1);

  const { data, isLoading } = useSync(async () => {
    if (!workspace?.org.id) {
      return { claims: [], customers: [], suppliers: [] };
    }
    const [claims, customers, suppliers] = await Promise.all([
      WarrantyClaimModel.find({
        where: {
          organization: workspace.org.id,
          branch: workspace.branch.id,
        },
        order: { id: "desc" },
        limit: { take: 500 },
      }),
      CustomerModel.find({
        where: { organization: workspace.org.id },
        select: { id: true, name: true, phone: true },
        limit: { take: 500 },
      }),
      SupplierModel.find({
        where: { organization: workspace.org.id },
        select: { id: true, name: true, phone: true },
        limit: { take: 500 },
      }),
    ]);

    return {
      claims: (claims ?? []) as any[],
      customers: (customers ?? []) as any[],
      suppliers: (suppliers ?? []) as any[],
    };
  }, [workspace?.org.id, workspace?.branch.id, refreshKey]);

  const claims = data?.claims ?? [];

  const customerMap = useMemo(() => {
    const map = new Map<number, { name: string; phone?: string }>();
    for (const c of data?.customers ?? []) {
      map.set(Number(c.id), { name: c.name, phone: c.phone ?? undefined });
    }
    return map;
  }, [data?.customers]);

  const supplierMap = useMemo(() => {
    const map = new Map<number, { name: string; phone?: string }>();
    for (const s of data?.suppliers ?? []) {
      map.set(Number(s.id), { name: s.name, phone: s.phone ?? undefined });
    }
    return map;
  }, [data?.suppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return claims.filter((row) => {
      const status = row.status as WarrantyStatus;
      const closed = isWarrantyClosed(status);
      const overdue = isWarrantyOverdue(
        String(row.expectedReturnDate ?? ""),
        status,
      );

      if (mode === "suppliers") {
        if (
          closed ||
          (row.direction !== "supplier_send" && status !== "sent_to_supplier")
        ) {
          return false;
        }
      } else if (mode === "overdue") {
        if (!overdue) return false;
      } else {
        if (directionFilter !== "all" && row.direction !== directionFilter) {
          return false;
        }
        if (statusFilter === "active" && closed) return false;
        if (statusFilter === "closed" && !closed) return false;
      }

      if (!q) return true;
      const custId = extractRelationId(row.customer);
      const suppId = extractRelationId(row.supplier);
      const custName = custId ? (customerMap.get(custId)?.name ?? "") : "";
      const suppName = suppId ? (supplierMap.get(suppId)?.name ?? "") : "";

      const haystack = [
        row.claimNo,
        row.productName,
        row.serialNumber,
        row.issueNote,
        custName,
        suppName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [claims, search, mode, directionFilter, statusFilter, customerMap, supplierMap]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const openCreate = () => {
    Drawer.open(
      "warranty:claim",
      {
        defaultDirection: mode === "suppliers" ? "supplier_send" : "customer_claim",
      },
      {
        title: "Add Warranty Claim",
        onSuccess: reload,
      },
    );
  };

  const openEdit = (row: any) => {
    Drawer.open(
      "warranty:claim",
      { claim: row },
      {
        title: `Edit ${row.claimNo}`,
        onSuccess: reload,
      },
    );
  };

  const handlePrintSlip = (row: any) => {
    if (!workspace) return;
    const custName =
      customerMap.get(extractRelationId(row.customer))?.name ?? "—";
    const suppName =
      supplierMap.get(extractRelationId(row.supplier))?.name ?? "—";
    const stLabel =
      WARRANTY_STATUS_META[row.status as WarrantyStatus]?.label ?? row.status;
    const win = window.open("", "_blank", "width=420,height=640");
    if (!win) {
      toast.add({ title: "Allow pop-ups to print claim slip.", type: "error" });
      return;
    }
    const esc = (s: unknown) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    win.document.write(`<!doctype html><html><head><title>${esc(row.claimNo)}</title>
      <style>
        body{font-family:system-ui,sans-serif;padding:20px;color:#111;max-width:360px;margin:0 auto;}
        h1{font-size:18px;margin:0 0 4px;} .sub{font-size:12px;color:#666;margin-bottom:16px;}
        .box{border:1px solid #ddd;border-radius:8px;padding:12px;font-size:12px;}
        .row{display:flex;justify-content:space-between;gap:12px;padding:5px 0;border-bottom:1px dashed #eee;}
        .row:last-child{border-bottom:none;} .lbl{color:#666;} .val{font-weight:600;text-align:right;}
        .note{margin-top:12px;font-size:12px;padding:10px;background:#f8f8f8;border-radius:6px;}
        @media print{button{display:none;}}
      </style></head><body>
      <h1>${esc(workspace.org.name)}</h1>
      <div class="sub">${esc(workspace.branch.name)} · Warranty Claim Slip</div>
      <div class="box">
        <div class="row"><span class="lbl">Claim No</span><span class="val">${esc(row.claimNo)}</span></div>
        <div class="row"><span class="lbl">Product</span><span class="val">${esc(row.productName)}</span></div>
        <div class="row"><span class="lbl">Serial / IMEI</span><span class="val">${esc(row.serialNumber || "—")}</span></div>
        <div class="row"><span class="lbl">Quantity</span><span class="val">${esc(row.quantity ?? 1)}</span></div>
        <div class="row"><span class="lbl">Customer</span><span class="val">${esc(custName)}</span></div>
        <div class="row"><span class="lbl">Supplier</span><span class="val">${esc(suppName)}</span></div>
        <div class="row"><span class="lbl">Received / Sent</span><span class="val">${esc(formatShortDate(row.givenDate))}</span></div>
        <div class="row"><span class="lbl">Expected Return</span><span class="val">${esc(formatShortDate(row.expectedReturnDate))}</span></div>
        <div class="row"><span class="lbl">Status</span><span class="val">${esc(stLabel)}</span></div>
      </div>
      ${row.issueNote ? `<div class="note"><strong>Issue:</strong> ${esc(row.issueNote)}</div>` : ""}
      <button onclick="window.print()" style="margin-top:16px;padding:8px 14px;width:100%;cursor:pointer;">Print Slip</button>
    </body></html>`);
    win.document.close();
  };

  const handleCreateTask = (row: any) => {
    const suppName =
      supplierMap.get(extractRelationId(row.supplier))?.name ?? "";
    Drawer.open(
      "tasks:task",
      {
        sourceApp: "warranty",
        entityType: "warranty_claim",
        entityId: Number(row.id),
        title: `Follow up warranty: ${row.claimNo} (${row.productName})`,
        description: suppName
          ? `Supplier: ${suppName}. Expected return: ${formatShortDate(row.expectedReturnDate)}.`
          : `Expected return: ${formatShortDate(row.expectedReturnDate)}.`,
        dueDate: String(row.expectedReturnDate ?? "") || undefined,
      },
      { title: "Create Follow-up Task" },
    );
  };

  const handleMarkReturned = async (row: any) => {
    try {
      await WarrantyClaimModel.update({
        where: { id: row.id },
        data: {
          status: "delivered",
          returnedDate: getTodayYmd(),
        },
      });
      toast.add({
        title: `${row.claimNo} marked as returned / delivered.`,
        type: "success",
      });
      reload();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to update status.",
        type: "error",
      });
    }
  };

  const handleDelete = (row: any) => {
    void Confirm.danger({
      title: "Delete warranty claim?",
      description: `This will permanently delete ${row.claimNo} (${row.productName}).`,
      onConfirm: async () => {
        await WarrantyClaimModel.delete({ where: { id: row.id } });
        toast.add({ title: "Warranty claim deleted.", type: "success" });
        reload();
      },
    });
  };

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        accessorKey: "claimNo",
        meta: {
          label: "Claim",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Claim",
        cell: ({ row }) => {
          const r = row.original;
          const dir = r.direction as WarrantyDirection;
          const dirMeta = WARRANTY_DIRECTION_META[dir];
          return (
            <div className="flex flex-col items-start gap-1">
              <span className="font-mono text-xs font-medium">{r.claimNo}</span>
              <Badge
                variant="outline"
                className={`text-[10px] ${dirMeta?.className ?? ""}`}
              >
                {dirMeta?.shortLabel ?? dir}
              </Badge>
            </div>
          );
        },
      },
      {
        accessorKey: "productName",
        meta: {
          label: "Product",
          skeleton: () => <Skeleton className="h-4 w-36" />,
        },
        header: "Product",
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div>
              <div className="text-sm font-medium">
                {r.productName}
                {Number(r.quantity) > 1 && (
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    ×{r.quantity}
                  </span>
                )}
              </div>
              {r.serialNumber && (
                <div className="font-mono text-[11px] text-muted-foreground">
                  SN: {r.serialNumber}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "party",
        enableSorting: false,
        meta: {
          label: "Party",
          skeleton: () => <Skeleton className="h-4 w-28" />,
        },
        header: "Party",
        cell: ({ row }) => {
          const r = row.original;
          const custId = extractRelationId(r.customer);
          const suppId = extractRelationId(r.supplier);
          const customer = custId ? customerMap.get(custId) : undefined;
          const supplier = suppId ? supplierMap.get(suppId) : undefined;

          if (!supplier && !customer) {
            return <span className="text-muted-foreground">—</span>;
          }
          return (
            <div className="text-xs">
              {supplier && (
                <div className="truncate">
                  <span className="text-muted-foreground">Sup: </span>
                  {supplier.name}
                </div>
              )}
              {customer && (
                <div className="truncate">
                  <span className="text-muted-foreground">Cust: </span>
                  {customer.name}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "givenDate",
        meta: {
          label: "Given / Duration",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Given / Duration",
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="text-xs whitespace-nowrap">
              <div>{formatShortDate(r.givenDate)}</div>
              <div className="text-muted-foreground">
                {Number(r.durationDays) === 30
                  ? "1 month (30d)"
                  : `${r.durationDays ?? 0} days`}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "expectedReturnDate",
        meta: {
          label: "Expected Return",
          skeleton: () => <Skeleton className="h-4 w-24" />,
        },
        header: "Expected Return",
        cell: ({ row }) => {
          const r = row.original;
          const status = r.status as WarrantyStatus;
          const closed = isWarrantyClosed(status);
          const expected = String(r.expectedReturnDate ?? "");
          const daysLeft = expected ? diffDaysFromToday(expected) : 0;
          const overdue = isWarrantyOverdue(expected, status);

          return (
            <div className="text-xs whitespace-nowrap">
              <div
                className={
                  overdue
                    ? "font-medium text-rose-600 dark:text-rose-400"
                    : ""
                }
              >
                {formatShortDate(expected)}
              </div>
              {!closed && expected && (
                <div
                  className={`text-[11px] ${
                    overdue
                      ? "font-medium text-rose-600 dark:text-rose-400"
                      : daysLeft <= 3
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-muted-foreground"
                  }`}
                >
                  {overdue
                    ? `${Math.abs(daysLeft)}d overdue`
                    : daysLeft === 0
                      ? "Due today"
                      : `${daysLeft}d left`}
                </div>
              )}
              {closed && r.returnedDate && (
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                  Returned {formatShortDate(r.returnedDate)}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        meta: {
          label: "Status",
          skeleton: () => <Skeleton className="h-5 w-20 rounded-full" />,
        },
        header: "Status",
        cell: ({ row }) => {
          const status = row.original.status as WarrantyStatus;
          const stMeta = WARRANTY_STATUS_META[status];
          return (
            <Badge
              variant="outline"
              className={`text-xs whitespace-nowrap ${stMeta?.className ?? ""}`}
            >
              {stMeta?.label ?? status}
            </Badge>
          );
        },
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        meta: {
          headerClassName: "w-48 text-right",
          cellClassName: "text-right",
        },
        header: () => null,
        cell: ({ row }) => {
          const r = row.original;
          const closed = isWarrantyClosed(r.status as WarrantyStatus);
          return (
            <div className="inline-flex items-center justify-end gap-1">
              {canManage && !closed && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs"
                  onClick={() => void handleMarkReturned(r)}
                  title="Mark as Returned / Delivered"
                >
                  <CheckCircle2 className="mr-1 size-3.5 text-emerald-600" />
                  Returned
                </Button>
              )}
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => handlePrintSlip(r)}
                title="Print Claim Slip"
              >
                <Printer className="size-3.5" />
              </Button>
              {hasTasksApp && !closed && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => handleCreateTask(r)}
                  title="Create Follow-up Task"
                >
                  <ListTodo className="size-3.5" />
                </Button>
              )}
              {canManage && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => openEdit(r)}
                  title="Edit"
                >
                  <Pencil className="size-3.5" />
                </Button>
              )}
              {canDelete && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() => handleDelete(r)}
                  title="Delete"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [customerMap, supplierMap, canManage, canDelete, hasTasksApp, workspace],
  );

  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-6">
      <SectionPageHeader
        title={title}
        description={description}
        actions={
          canManage && (
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              Add Warranty
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={pagedRows}
        getRowId={(r) => String(r.id)}
        isLoading={isLoading}
        pagination={{
          page,
          pageSize,
          totalItems: filtered.length,
          onPageChange: setPage,
          onPageSizeChange: (next) => {
            setPageSize(next);
            setPage(1);
          },
        }}
        toolbar={
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {mode === "all" ? (
              <Tabs
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter((v as "all" | "active" | "closed") || "all");
                  setPage(1);
                }}
              >
                <TabsList variant="line">
                  <TabsTrigger value="all" className="px-3">
                    All
                  </TabsTrigger>
                  <TabsTrigger value="active" className="px-3">
                    Active
                  </TabsTrigger>
                  <TabsTrigger value="closed" className="px-3">
                    Returned
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            ) : (
              <div />
            )}

            <div className="flex flex-wrap items-center gap-2">
              {mode === "all" && (
                <Select
                  value={directionFilter}
                  onValueChange={(v) => {
                    setDirectionFilter(
                      (v as "all" | WarrantyDirection) || "all",
                    );
                    setPage(1);
                  }}
                >
                  <SelectTrigger size="sm" className="w-36 bg-card">
                    <SelectValue>
                      {directionFilter === "all"
                        ? "Both Sides"
                        : directionFilter === "supplier_send"
                          ? "Supplier"
                          : "Customer"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Both Sides</SelectItem>
                    <SelectItem value="supplier_send">Supplier</SelectItem>
                    <SelectItem value="customer_claim">Customer</SelectItem>
                  </SelectContent>
                </Select>
              )}

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search claim, product, serial..."
                  className="h-8 bg-card pl-8 text-sm"
                />
              </div>
            </div>
          </div>
        }
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ShieldCheck />
              </EmptyMedia>
              <EmptyTitle>No warranty records found</EmptyTitle>
              <EmptyDescription>
                {mode === "overdue"
                  ? "Great! No warranty items are past their expected return date."
                  : "Record products sent to suppliers or received from customers for warranty."}
              </EmptyDescription>
            </EmptyHeader>
            {canManage && mode !== "overdue" && (
              <Button type="button" size="sm" onClick={openCreate}>
                <Plus className="mr-1.5 size-4" />
                Add Warranty
              </Button>
            )}
          </Empty>
        }
      />
    </div>
  );
}
