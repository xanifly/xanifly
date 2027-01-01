import { Pencil, Plus, TicketPercent, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "xanos/ui";
import { CouponModel, type CouponType } from "../db";
import type { CouponRow } from "../drawers";
import { promotionsPermission } from "../permission";

export default function PromotionsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const canManage = promotionsPermission.has("manage");
  const canDelete = promotionsPermission.has("delete");

  const state = useSync(async () => {
    if (!orgId) return [] as CouponRow[];
    const rows = await CouponModel.find({
      where: { organization: orgId },
      order: { id: "desc" },
      cache: true,
    });
    return rows.map((r: any) => ({
      id: Number(r.id),
      code: String(r.code ?? ""),
      title: String(r.title ?? ""),
      type: (r.type === "flat" ? "flat" : "percent") as CouponType,
      value: Number(r.value ?? 0),
      minOrderAmount: Number(r.minOrderAmount ?? 0),
      usageLimit: r.usageLimit ? Number(r.usageLimit) : null,
      usedCount: Number(r.usedCount ?? 0),
      startsAt: r.startsAt ? String(r.startsAt) : null,
      expiresAt: r.expiresAt ? String(r.expiresAt) : null,
      status: r.status === "inactive" ? "inactive" : "active",
    }));
  }, [orgId]);

  const rows = state.data ?? [];
  if (!workspace) return null;

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Coupons & Offers"
        description="Manage discount codes, minimum spend rules & expiration dates"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() =>
                Drawer.open(
                  "promotions:coupon",
                  { coupon: null },
                  { title: "New Coupon", onSuccess: () => void state.reload() },
                )
              }
            >
              <Plus className="mr-1.5 size-4" />
              New Coupon
            </Button>
          )
        }
      />

      {rows.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <TicketPercent />
            </EmptyMedia>
            <EmptyTitle>No coupons yet</EmptyTitle>
            <EmptyDescription>
              Create your first promo code to boost sales and reward customers.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Offer</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead className="hidden md:table-cell">Min Order</TableHead>
                <TableHead className="hidden sm:table-cell">Usage</TableHead>
                <TableHead>Status</TableHead>
                {(canManage || canDelete) && (
                  <TableHead className="w-24 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-semibold">
                      {c.code}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="text-xs font-medium">{c.title}</div>
                    {c.expiresAt && (
                      <div className="text-[11px] text-muted-foreground">
                        Expires: {c.expiresAt.slice(0, 10)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold">
                    {c.type === "percent"
                      ? `${c.value}%`
                      : `${currency} ${c.value.toFixed(2)}`}
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">
                    {c.minOrderAmount > 0
                      ? `${currency} ${c.minOrderAmount.toFixed(2)}`
                      : "None"}
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs sm:table-cell">
                    {c.usedCount}
                    {c.usageLimit ? ` / ${c.usageLimit}` : ""}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={c.status === "active" ? "default" : "outline"}
                      className="text-[10px] capitalize"
                    >
                      {c.status}
                    </Badge>
                  </TableCell>
                  {(canManage || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1">
                        {canManage && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() =>
                              Drawer.open(
                                "promotions:coupon",
                                { coupon: c },
                                {
                                  title: `Edit ${c.code}`,
                                  onSuccess: () => void state.reload(),
                                },
                              )
                            }
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              void Confirm.danger({
                                title: `Delete coupon ${c.code}?`,
                                description:
                                  "This promo code will be permanently removed.",
                                onConfirm: async () => {
                                  await CouponModel.delete({
                                    where: { id: c.id },
                                  });
                                  toast.add({
                                    title: `Coupon ${c.code} deleted.`,
                                    type: "success",
                                  });
                                  await state.reload();
                                },
                              })
                            }
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
