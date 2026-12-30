import {
  Building2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  User,
} from "lucide-react";
import { useSync } from "xansync";
import { navigate } from "xanix";
import { Drawer, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  ScrollArea,
  Skeleton,
} from "xanos/ui";
import { SupplierLinkModel, SupplierModel } from "../db";
import {
  formatMoney,
  mapSupplierRow,
  PAYMENT_TERMS_LABELS,
  SUPPLIER_STATUS_META,
  type SupplierRow,
} from "../lib/supplierUtils";
import { suppliersPermission } from "../permission";

export function SupplierPreviewDrawer({
  supplierId,
  initialSupplier,
  onClose,
}: {
  supplierId: number;
  initialSupplier?: SupplierRow | null;
  onClose: () => void;
}) {
  const workspace = useUserBranchWorkspace();
  const currency = workspace?.org.currency ?? "BDT";
  const canEdit = suppliersPermission.has("edit");

  const { data: loaded, isLoading } = useSync(async () => {
    if (!supplierId) return initialSupplier ?? null;
    const raw = await SupplierModel.findById(supplierId).catch(() => null);
    if (!raw) return initialSupplier ?? null;
    return mapSupplierRow(raw);
  }, [supplierId]);

  const orgId = workspace?.org.id ?? 0;
  const hasProductsApp = Boolean(
    workspace?.org.installedApps.includes("products"),
  );

  const { data: linkedProductCount } = useSync(async () => {
    if (!hasProductsApp || !orgId || !supplierId) return 0;
    const links = (await SupplierLinkModel.find({
      where: {
        organization: orgId,
        supplier: supplierId,
        entityType: "product",
      },
      select: { id: true, entityId: true },
    }).catch(() => [])) as any[];
    return new Set(
      (links ?? []).map((l) => Number(l.entityId ?? 0)).filter((id) => id > 0),
    ).size;
  }, [hasProductsApp, orgId, supplierId]);

  const supplier = loaded ?? initialSupplier ?? null;
  const initials =
    supplier?.name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase() || "S";

  if (isLoading && !supplier) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-center gap-3">
          <Skeleton className="size-14 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-10 text-center text-sm text-muted-foreground">
        <Building2 className="size-8 opacity-40" />
        Supplier not found.
      </div>
    );
  }

  const statusMeta = SUPPLIER_STATUS_META[supplier.status];

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          {/* Header */}
          <div className="flex items-center gap-3.5">
            <Avatar className="size-14 shrink-0 border">
              {supplier.logo && (
                <AvatarImage
                  src={supplier.logo}
                  alt={supplier.name}
                  className="object-cover"
                />
              )}
              <AvatarFallback className="text-base font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold">
                  {supplier.name}
                </h2>
                <Badge variant={statusMeta.variant} className="text-[10px]">
                  {statusMeta.label}
                </Badge>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {supplier.code && (
                  <span className="font-mono">{supplier.code}</span>
                )}
                {supplier.city && <span>· {supplier.city}</span>}
              </div>
            </div>
          </div>

          {/* Financial summary */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border bg-muted/25 p-3">
              <div className="text-[11px] text-muted-foreground">Purchased</div>
              <div className="mt-1 font-mono text-xs font-semibold">
                {formatMoney(supplier.totalPurchased, currency)}
              </div>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3">
              <div className="text-[11px] text-muted-foreground">Paid</div>
              <div className="mt-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {formatMoney(supplier.totalPaid, currency)}
              </div>
            </div>
            <div className="rounded-lg border bg-muted/25 p-3">
              <div className="text-[11px] text-muted-foreground">Payable</div>
              <div className="mt-1 font-mono text-xs font-semibold text-rose-600 dark:text-rose-400">
                {formatMoney(supplier.payableBalance, currency)}
              </div>
            </div>
          </div>

          {/* Contact Details */}
          <div className="flex flex-col gap-2.5 border-t pt-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Contact Information
            </span>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center gap-2.5">
                <User className="size-4 shrink-0 text-muted-foreground" />
                <span>{supplier.contactPerson || "—"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="size-4 shrink-0 text-muted-foreground" />
                {supplier.phone ? (
                  <a
                    href={`tel:${supplier.phone}`}
                    className="font-mono hover:underline"
                  >
                    {supplier.phone}
                  </a>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="size-4 shrink-0 text-muted-foreground" />
                {supplier.email ? (
                  <a
                    href={`mailto:${supplier.email}`}
                    className="truncate hover:underline"
                  >
                    {supplier.email}
                  </a>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </div>
              {supplier.website && (
                <div className="flex items-center gap-2.5">
                  <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
                  <a
                    href={
                      supplier.website.startsWith("http")
                        ? supplier.website
                        : `https://${supplier.website}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="truncate text-primary hover:underline"
                  >
                    {supplier.website}
                  </a>
                </div>
              )}
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>
                  {[supplier.address, supplier.city].filter(Boolean).join(", ") ||
                    "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Terms */}
          <div className="flex flex-col gap-2.5 border-t pt-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Terms &amp; Details
            </span>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border p-3">
                <div className="text-muted-foreground">Payment Terms</div>
                <div className="mt-0.5 font-medium">
                  {PAYMENT_TERMS_LABELS[supplier.paymentTerms] ??
                    supplier.paymentTerms}
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Clock className="size-3" />
                  Lead Time
                </div>
                <div className="mt-0.5 font-mono font-medium">
                  {supplier.leadTimeDays} days
                </div>
              </div>
            </div>
            {supplier.taxId && (
              <div className="text-xs text-muted-foreground">
                Tax / BIN ID:{" "}
                <span className="font-mono font-medium text-foreground">
                  {supplier.taxId}
                </span>
              </div>
            )}
            {supplier.bankDetails && (
              <div className="rounded-lg bg-muted/30 p-3 text-xs">
                <div className="mb-1 font-medium text-muted-foreground">
                  Bank Details
                </div>
                <p className="whitespace-pre-wrap">{supplier.bankDetails}</p>
              </div>
            )}
            {supplier.note && (
              <div className="rounded-lg bg-muted/30 p-3 text-xs">
                <div className="mb-1 font-medium text-muted-foreground">
                  Note
                </div>
                <p className="whitespace-pre-wrap">{supplier.note}</p>
              </div>
            )}
          </div>

          {/* Linked Products Count */}
          {hasProductsApp && workspace && (
            <div className="flex items-center justify-between rounded-lg border bg-muted/25 px-3.5 py-3 text-xs">
              <div className="flex items-center gap-2.5">
                <Package className="size-4 shrink-0 text-muted-foreground" />
                <div>
                  <div className="font-medium text-foreground">
                    Linked Products
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">
                    {linkedProductCount ?? 0}{" "}
                    {(linkedProductCount ?? 0) === 1 ? "product" : "products"}
                  </div>
                </div>
              </div>
              {(linkedProductCount ?? 0) > 0 && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    onClose();
                    navigate(
                      `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/products/list?supplier=${supplier.id}`,
                    );
                  }}
                >
                  View Products
                </Button>
              )}
            </div>
          )}
        </div>
      </ScrollArea>

      <div className="flex items-center justify-end gap-2 border-t p-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
        {canEdit && (
          <Button
            type="button"
            onClick={() => {
              onClose();
              Drawer.open(
                "suppliers:create",
                { supplier, readOnly: false },
                { title: `Edit ${supplier.name}` },
              );
            }}
          >
            <Pencil className="mr-1.5 size-3.5" />
            Edit Supplier
          </Button>
        )}
      </div>
    </div>
  );
}
