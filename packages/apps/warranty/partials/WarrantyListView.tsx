import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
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
import { TaskModel } from "@xanos/tasks/db";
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
      return { claims: [], customers: [], suppliers: [], tasks: [] };
    }
    const [claims, customers, suppliers, tasks] = await Promise.all([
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
      hasTasksApp
        ? TaskModel.find({
            where: {
              organization: workspace.org.id,
              sourceApp: "warranty",
              entityType: "warranty_claim",
            },
            order: { id: "desc" },
            limit: { take: 500 },
          }).catch(() => [])
        : Promise.resolve([]),
    ]);

    return {
      claims: (claims ?? []) as any[],
      customers: (customers ?? []) as any[],
      suppliers: (suppliers ?? []) as any[],
      tasks: (tasks ?? []) as any[],
    };
  }, [workspace?.org.id, workspace?.branch.id, hasTasksApp, refreshKey]);

  const claims = data?.claims ?? [];

  const taskByClaimId = useMemo(() => {
    const map = new Map<number, any>();
    for (const t of data?.tasks ?? []) {
      const eId = Number(t.entityId ?? 0);
      if (eId > 0 && !map.has(eId)) {
        map.set(eId, t);
      }
    }
    return map;
  }, [data?.tasks]);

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

  const buildClaimInvoiceHtml = (row: any, autoPrint = false): string => {
    if (!workspace) return "";
    const customer = customerMap.get(extractRelationId(row.customer));
    const supplier = supplierMap.get(extractRelationId(row.supplier));
    const stLabel =
      WARRANTY_STATUS_META[row.status as WarrantyStatus]?.label ?? row.status;
    const dirMeta =
      WARRANTY_DIRECTION_META[row.direction as WarrantyDirection];
    const currency = workspace.org.currency ?? "BDT";
    const cost = Number(row.serviceCost ?? 0);
    const esc = (s: unknown) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const branchContact = [workspace.branch.phone, workspace.branch.address]
      .filter(Boolean)
      .map(esc)
      .join(" · ");

    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(row.claimNo)} - Warranty Claim</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111827;
      background: #fff;
      max-width: 780px;
      margin: 0 auto;
      padding: 36px 40px;
      font-size: 13px;
      line-height: 1.5;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 20px;
    }
    .toolbar button {
      padding: 7px 14px;
      font-size: 12px;
      font-weight: 600;
      border-radius: 6px;
      border: 1px solid #d1d5db;
      background: #111827;
      color: #fff;
      cursor: pointer;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      border-bottom: 2px solid #111827;
      padding-bottom: 18px;
      margin-bottom: 24px;
    }
    .brand h1 { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
    .brand .sub { margin-top: 3px; color: #4b5563; font-size: 12px; }
    .doc-meta { text-align: right; }
    .doc-meta .title { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #6b7280; }
    .doc-meta .no { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 17px; font-weight: 700; margin-top: 2px; }
    .badge {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      border: 1px solid #d1d5db;
      background: #f3f4f6;
      color: #111827;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-bottom: 26px;
    }
    .label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #6b7280;
      margin-bottom: 6px;
    }
    .meta-line { font-size: 12.5px; color: #374151; margin-top: 2px; }
    .meta-line strong { color: #111827; }
    .meta-right { text-align: right; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    thead th {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #4b5563;
      background: #f9fafb;
      border-top: 1px solid #e5e7eb;
      border-bottom: 1px solid #e5e7eb;
      padding: 10px 12px;
      text-align: left;
    }
    tbody td {
      padding: 14px 12px;
      border-bottom: 1px solid #e5e7eb;
      vertical-align: top;
    }
    .right { text-align: right; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .muted { color: #6b7280; font-size: 11.5px; margin-top: 3px; }
    .summary {
      width: 280px;
      margin-left: auto;
      margin-top: 18px;
      font-size: 12.5px;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      color: #374151;
    }
    .summary-row.total {
      border-top: 1.5px solid #111827;
      margin-top: 6px;
      padding-top: 8px;
      font-weight: 700;
      font-size: 14px;
      color: #111827;
    }
    .notes {
      margin-top: 24px;
      padding: 12px 14px;
      background: #f9fafb;
      border-left: 3px solid #111827;
      border-radius: 0 6px 6px 0;
      font-size: 12.5px;
    }
    .notes .note-title { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #4b5563; margin-bottom: 3px; }
    .terms {
      margin-top: 24px;
      font-size: 11px;
      color: #6b7280;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 64px;
      margin-top: 56px;
    }
    .sig {
      border-top: 1px solid #9ca3af;
      padding-top: 6px;
      text-align: center;
      font-size: 11.5px;
      color: #4b5563;
    }
    @media print {
      body { padding: 12px 0; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button onclick="window.print()">Print Invoice</button>
  </div>

  <div class="header">
    <div class="brand">
      <h1>${esc(workspace.org.name)}</h1>
      <div class="sub">${esc(workspace.branch.name)}</div>
      ${branchContact ? `<div class="sub">${branchContact}</div>` : ""}
    </div>
    <div class="doc-meta">
      <div class="title">Warranty Claim Invoice</div>
      <div class="no">${esc(row.claimNo)}</div>
      <div class="badge">${esc(stLabel)}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div>
      ${customer ? `
        <div class="label">Customer</div>
        <div class="meta-line"><strong>${esc(customer.name)}</strong></div>
        ${customer.phone ? `<div class="meta-line mono">${esc(customer.phone)}</div>` : ""}
      ` : ""}
      ${supplier ? `
        <div class="label" style="${customer ? "margin-top:14px;" : ""}">Supplier / Service Center</div>
        <div class="meta-line"><strong>${esc(supplier.name)}</strong></div>
        ${supplier.phone ? `<div class="meta-line mono">${esc(supplier.phone)}</div>` : ""}
      ` : ""}
      ${!customer && !supplier ? `
        <div class="label">Party</div>
        <div class="meta-line">Walk-in / Internal</div>
      ` : ""}
    </div>
    <div class="meta-right">
      <div class="label">Claim Details</div>
      <div class="meta-line">Type: <strong>${esc(dirMeta?.label ?? row.direction)}</strong></div>
      <div class="meta-line">Received / Sent: <strong>${esc(formatShortDate(row.givenDate))}</strong></div>
      <div class="meta-line">Expected Return: <strong>${esc(formatShortDate(row.expectedReturnDate))}</strong></div>
      ${row.returnedDate ? `<div class="meta-line">Completed Date: <strong>${esc(formatShortDate(row.returnedDate))}</strong></div>` : ""}
      <div class="meta-line">Turnaround: <strong>${esc(Number(row.durationDays ?? 0))} days</strong></div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Product / Description</th>
        <th class="right" style="width:80px;">Qty</th>
        <th class="right" style="width:140px;">Status</th>
        <th class="right" style="width:130px;">Est. Return</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <strong>${esc(row.productName)}</strong>
          ${row.serialNumber ? `<div class="muted mono">Serial / IMEI: ${esc(row.serialNumber)}</div>` : ""}
          ${row.issueNote ? `<div class="muted">Issue: ${esc(row.issueNote)}</div>` : ""}
        </td>
        <td class="right mono">${esc(row.quantity ?? 1)}</td>
        <td class="right">${esc(stLabel)}</td>
        <td class="right">${esc(formatShortDate(row.expectedReturnDate))}</td>
      </tr>
    </tbody>
  </table>

  ${cost > 0 ? `
    <div class="summary">
      <div class="summary-row total">
        <span>Service Cost</span>
        <span class="mono">${esc(currency)} ${cost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </div>
    </div>
  ` : ""}

  ${row.resolutionNote ? `
    <div class="notes">
      <div class="note-title">Resolution Note</div>
      <div>${esc(row.resolutionNote)}</div>
    </div>
  ` : ""}

  <div class="terms">
    Please present this warranty claim invoice when collecting your item. Warranty coverage is subject to inspection and brand/service terms.
  </div>

  <div class="signatures">
    <div class="sig">Customer Signature</div>
    <div class="sig">Authorized Signature</div>
  </div>
  ${autoPrint ? `<script>window.onload = function(){ window.print(); };</script>` : ""}
</body>
</html>`;
  };

  const handlePrintSlip = (row: any) => {
    if (!workspace) return;
    const win = window.open("", "_blank", "width=860,height=780");
    if (!win) {
      toast.add({ title: "Allow pop-ups to print claim invoice.", type: "error" });
      return;
    }
    win.document.open();
    win.document.write(buildClaimInvoiceHtml(row, true));
    win.document.close();
  };

  const handleDownloadInvoice = async (row: any) => {
    if (!workspace) return;
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.left = "-9999px";
    iframe.style.top = "0";
    iframe.style.width = "794px";
    iframe.style.height = "1123px";
    iframe.style.border = "0";
    iframe.style.background = "#ffffff";
    document.body.appendChild(iframe);

    try {
      const html = buildClaimInvoiceHtml(row, false);
      const docRef = iframe.contentDocument;
      if (!docRef) throw new Error("Unable to initialize PDF renderer.");
      docRef.open();
      docRef.write(html);
      docRef.close();

      // Hide the print toolbar in the downloaded PDF
      const toolbar = docRef.querySelector(".toolbar") as HTMLElement | null;
      if (toolbar) toolbar.style.display = "none";

      await docRef.fonts?.ready;
      await new Promise((r) => setTimeout(r, 80));

      const [{ toPng }, { jsPDF }] = await Promise.all([
        import("html-to-image"),
        import("jspdf"),
      ]);

      const dataUrl = await toPng(docRef.body, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        cacheBust: true,
      });

      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to render invoice image."));
      });

      const pdf = new jsPDF({ unit: "pt", format: "a4" });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const imgH = (img.height * pdfW) / img.width;
      const finalH = Math.min(imgH, pdfH);

      pdf.addImage(dataUrl, "PNG", 0, 0, pdfW, finalH);
      pdf.save(`${row.claimNo || "warranty-claim"}.pdf`);
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to generate PDF.",
        type: "error",
      });
    } finally {
      iframe.remove();
    }
  };

  const handleOpenTask = (row: any) => {
    const existingTask = taskByClaimId.get(Number(row.id));
    if (existingTask) {
      Drawer.open(
        "tasks:task",
        {
          task: existingTask,
          onChanged: reload,
        },
        {
          title: String(existingTask.title || `Task · ${row.claimNo}`),
          onSuccess: reload,
        },
      );
      return;
    }
    Drawer.open(
      "tasks:task",
      {
        sourceApp: "warranty",
        entityType: "warranty_claim",
        entityId: Number(row.id),
        onChanged: reload,
      },
      {
        title: `Follow-up · ${row.claimNo}`,
        onSuccess: reload,
      },
    );
  };

  const handleMarkCompleted = (row: any) => {
    void Confirm.open({
      title: `Mark ${row.claimNo} as completed?`,
      description: `This will close the warranty claim for ${row.productName} and record today as the completion date.`,
      confirmText: "Mark Complete",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          await WarrantyClaimModel.update({
            where: { id: row.id },
            data: {
              status: "completed",
              returnedDate: getTodayYmd(),
            },
          });
          toast.add({
            title: `${row.claimNo} marked as completed.`,
            type: "success",
          });
          reload();
        } catch (err) {
          toast.add({
            title:
              err instanceof Error ? err.message : "Failed to update status.",
            type: "error",
          });
        }
      },
    });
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
                  Completed {formatShortDate(r.returnedDate)}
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
                  onClick={() => handleMarkCompleted(r)}
                  title="Mark as Complete"
                >
                  <CheckCircle2 className="mr-1 size-3.5 text-emerald-600" />
                  Complete
                </Button>
              )}
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => handlePrintSlip(r)}
                title="Print Claim Invoice"
              >
                <Printer className="size-3.5" />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => void handleDownloadInvoice(r)}
                title="Download PDF Invoice"
              >
                <Download className="size-3.5" />
              </Button>
              {hasTasksApp && !closed && (() => {
                const hasTask = taskByClaimId.has(Number(r.id));
                return (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className={hasTask ? "text-primary hover:text-primary" : ""}
                    onClick={() => handleOpenTask(r)}
                    title={
                      hasTask ? "View Follow-up Task" : "Create Follow-up Task"
                    }
                  >
                    <ListTodo className="size-3.5" />
                  </Button>
                );
              })()}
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
    [customerMap, supplierMap, taskByClaimId, canManage, canDelete, hasTasksApp, workspace],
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
                    Completed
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
