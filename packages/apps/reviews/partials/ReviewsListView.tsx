import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Flag,
  MoreHorizontal,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { useSync } from "xansync";
import { Auth, Confirm, Drawer, getRegisteredApps } from "xanos";
import { useDataTable, useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  DataTableColumnHeader,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  SectionPageHeader,
  toast,
} from "xanos/ui";
import { type ColumnDef } from "@tanstack/react-table";
import { type ReviewStatus } from "../db";
import {
  EMPTY_PAGINATED_REVIEWS,
  EMPTY_REVIEWS_META,
  fetchPaginatedReviews,
  fetchReviewsMeta,
  type ReviewSortField,
  type ReviewsViewMode,
} from "../lib/reviewData";
import { Reviews } from "../lib/reviews";
import {
  REVIEW_STATUS_META,
  formatReviewAppName,
  formatShortDate,
} from "../lib/reviewsUtils";
import { reviewsPermission } from "../permission";

interface ReviewsListViewProps {
  mode: ReviewsViewMode;
  title: string;
  description: string;
  initialAppFilter?: string;
  lockedSourceApp?: string;
}

export function ReviewsListView({
  mode,
  title,
  description,
  initialAppFilter,
  lockedSourceApp,
}: ReviewsListViewProps) {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const canRate = reviewsPermission.has("rate") || reviewsPermission.has("manage");
  const canManage = reviewsPermission.has("manage");
  const canViewAll = reviewsPermission.has("view_all") || canManage;
  const canDelete = reviewsPermission.has("delete");
  const scopeToMine = !canViewAll;

  const table = useDataTable({
    q: "",
    status: "all",
    stars: "all",
    app: lockedSourceApp ?? initialAppFilter ?? "all",
    page: 1,
    pageSize: 15,
  });
  const search = table.search;
  const statusFilter = table.filters.status;
  const starFilter = table.filters.stars;
  const appFilter = lockedSourceApp ?? table.filters.app;
  const page = table.page;
  const pageSize = table.pageSize;
  const sorting = table.sorting;
  const [bulkBusy, setBulkBusy] = useState(false);

  const sortField: ReviewSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "review" ||
      first.id === "status" ||
      first.id === "createdAt"
    ) {
      return first.id;
    }
    return "id";
  })();
  const sortDirection: "asc" | "desc" = sorting[0]
    ? sorting[0].desc
      ? "desc"
      : "asc"
    : "desc";

  const {
    data: metaRaw,
    reload: reloadMeta,
  } = useSync(
    () => fetchReviewsMeta({ orgId, currentUserId, scopeToMine }),
    [orgId, currentUserId, scopeToMine],
  );

  const {
    data: pagedRaw,
    isLoading: isPageLoading,
    reload: reloadReviews,
  } = useSync(
    () =>
      fetchPaginatedReviews({
        orgId,
        mode,
        currentUserId,
        scopeToMine,
        page,
        pageSize,
        statusFilter,
        starFilter,
        appFilter,
        searchQuery: search,
        sortField,
        sortDirection,
      }),
    [
      orgId,
      mode,
      currentUserId,
      scopeToMine,
      page,
      pageSize,
      statusFilter,
      starFilter,
      appFilter,
      search,
      sortField,
      sortDirection,
    ],
  );

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      table.setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const meta = metaRaw ?? EMPTY_REVIEWS_META;
  const paged = pagedRaw ?? EMPTY_PAGINATED_REVIEWS;
  const isTableLoading = isPageLoading && !pagedRaw;

  const lockedAppConfig = useMemo(() => {
    if (!lockedSourceApp) return null;
    return (
      getRegisteredApps().find((a) => a.id === lockedSourceApp)?.apps
        ?.reviews ?? null
    );
  }, [lockedSourceApp]);

  const targetSourcesKey = useMemo(() => {
    const sources = new Set<string>();
    for (const r of paged.reviews) {
      if (r.entityId && r.sourceApp) sources.add(String(r.sourceApp));
    }
    return Array.from(sources).sort().join(",");
  }, [paged.reviews]);

  const targetBranchId = workspace?.branch.id ?? 0;
  const { data: targetInfoRaw } = useSync(async () => {
    if (!orgId || !targetSourcesKey) {
      return {} as Record<
        string,
        { name: string; subtitle?: string | null; image?: string | null }
      >;
    }
    const sources = targetSourcesKey.split(",").filter(Boolean);
    const apps = getRegisteredApps();
    const map: Record<
      string,
      { name: string; subtitle?: string | null; image?: string | null }
    > = {};
    await Promise.all(
      sources.map(async (src) => {
        const loader = apps.find((a) => a.id === src)?.apps?.reviews
          ?.loadTargets;
        if (!loader) return;
        const items = await loader({ orgId, branchId: targetBranchId }).catch(
          () => [],
        );
        for (const item of items ?? []) {
          map[`${src}:${item.id}`] = {
            name: item.name,
            subtitle: item.subtitle ?? null,
            image: item.image ?? null,
          };
        }
      }),
    );
    return map;
  }, [orgId, targetBranchId, targetSourcesKey]);
  const targetInfoMap = targetInfoRaw ?? {};

  const reloadAll = () => {
    void reloadMeta();
    void reloadReviews();
  };

  const openCreate = () => {
    const resolvedSource = lockedSourceApp || initialAppFilter || "reviews";
    Drawer.open(
      "reviews:rate",
      {
        review: null,
        sourceApp: resolvedSource,
        lockSourceApp: Boolean(lockedSourceApp),
        onChanged: reloadAll,
      },
      { title: "Submit Review", onSuccess: reloadAll },
    );
  };

  const openEdit = (review: any) => {
    Drawer.open(
      "reviews:rate",
      { review, onChanged: reloadAll },
      { title: review?.title || "Review Details", onSuccess: reloadAll },
    );
  };

  const handleSetStatus = async (review: any, nextStatus: ReviewStatus) => {
    await Reviews.setStatus(Number(review.id), nextStatus);
    toast.add({
      title: `Marked as ${REVIEW_STATUS_META[nextStatus].label}.`,
      type: "success",
    });
    reloadAll();
  };

  const handleDelete = (review: any) => {
    void Confirm.danger({
      title: "Delete this review?",
      description: "This review and its feedback will be permanently removed.",
      onConfirm: async () => {
        await Reviews.delete(Number(review.id));
        toast.add({ title: "Review deleted.", type: "success" });
        reloadAll();
      },
    });
  };

  const handleBulkDelete = (rows: any[], clearSelection: () => void) => {
    const ids = rows.map((r) => Number(r.id)).filter((id) => id > 0);
    if (ids.length === 0) return;
    void Confirm.danger({
      title: `Delete ${ids.length} selected review(s)?`,
      description: "Selected reviews will be permanently removed.",
      onConfirm: async () => {
        setBulkBusy(true);
        try {
          await Reviews.bulkDelete(ids);
          toast.add({
            title: `${ids.length} review(s) deleted.`,
            type: "success",
          });
          clearSelection();
          reloadAll();
        } finally {
          setBulkBusy(false);
        }
      },
    });
  };

  const columns = useMemo<ColumnDef<any>[]>(
    () => [
      {
        id: "target",
        header: lockedAppConfig?.label || "Target",
        cell: ({ row }) => {
          const r = row.original;
          const info =
            r.entityId && r.sourceApp
              ? targetInfoMap[`${r.sourceApp}:${r.entityId}`]
              : undefined;
          const displayName = info?.name || (r.entityId ? `#${r.entityId}` : "General");
          const initial = displayName.trim().slice(0, 1).toUpperCase() || "?";
          const canOpenTarget = Boolean(
            r.entityId &&
              (r.sourceApp === "products" ||
                r.sourceApp === "orders" ||
                r.sourceApp === "customers"),
          );
          const openTarget = (e: React.MouseEvent) => {
            if (!canOpenTarget || !r.entityId) return;
            e.stopPropagation();
            if (r.sourceApp === "products") {
              Drawer.open("products:view", { productId: Number(r.entityId) });
            } else if (r.sourceApp === "orders") {
              Drawer.open("orders:view", { orderId: Number(r.entityId) });
            } else if (r.sourceApp === "customers") {
              Drawer.open("customers:view", { customerId: Number(r.entityId) });
            }
          };
          return (
            <button
              type="button"
              onClick={openTarget}
              disabled={!canOpenTarget}
              className={`flex min-w-44 items-center gap-2.5 text-left ${
                canOpenTarget ? "group cursor-pointer" : "cursor-default"
              }`}
            >
              {info?.image ? (
                <img
                  src={info.image}
                  alt={displayName}
                  className="size-8 shrink-0 rounded-md border object-cover"
                />
              ) : (
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted text-xs font-semibold text-muted-foreground">
                  {initial}
                </div>
              )}
              <div className="min-w-0">
                <div
                  className={`max-w-48 truncate text-xs font-medium text-foreground ${
                    canOpenTarget ? "group-hover:underline" : ""
                  }`}
                >
                  {displayName}
                </div>
                {info?.subtitle && (
                  <div className="max-w-48 truncate text-[11px] capitalize text-muted-foreground">
                    {info.subtitle}
                  </div>
                )}
              </div>
            </button>
          );
        },
      },
      {
        accessorKey: "review",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Score" />
        ),
        cell: ({ row }) => {
          const score = Number(row.original.review ?? 0);
          return (
            <div className="flex items-center gap-1 whitespace-nowrap">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`size-3.5 ${
                    s <= score
                      ? "fill-amber-400 text-amber-400"
                      : "text-muted-foreground/30"
                  }`}
                />
              ))}
              <span className="ml-1 font-mono text-xs font-semibold">
                {score}.0
              </span>
            </div>
          );
        },
      },
      {
        id: "feedback",
        header: "Feedback",
        cell: ({ row }) => {
          const r = row.original;
          if (!r.title && !r.comment) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <div className="max-w-md min-w-44">
              {r.title && (
                <div className="truncate text-xs font-medium">{r.title}</div>
              )}
              {r.comment && (
                <div
                  className={
                    r.title
                      ? "line-clamp-1 text-[11px] text-muted-foreground"
                      : "line-clamp-2 text-xs text-foreground"
                  }
                >
                  {r.comment}
                </div>
              )}
            </div>
          );
        },
      },
      ...(!lockedSourceApp
        ? [
            {
              id: "app",
              header: "App",
              cell: ({ row }: { row: { original: any } }) => (
                <Badge variant="outline" className="text-[10px]">
                  {formatReviewAppName(row.original.sourceApp)}
                </Badge>
              ),
            } satisfies ColumnDef<any>,
          ]
        : []),
      {
        id: "ratedBy",
        header: "Rated By",
        cell: ({ row }) => {
          const name = String(row.original.ratedByName || "User").trim();
          const initials = name
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0] ?? "")
            .join("")
            .toUpperCase() || "U";
          return (
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full border bg-muted text-[10px] font-semibold text-muted-foreground">
                {initials}
              </span>
              <span className="text-xs text-muted-foreground">{name}</span>
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const st = row.original.status as ReviewStatus;
          const stMeta = REVIEW_STATUS_META[st];
          return (
            <Badge
              variant="outline"
              className={`whitespace-nowrap text-[10px] ${stMeta?.className ?? ""}`}
            >
              {stMeta?.label ?? st}
            </Badge>
          );
        },
      },
      {
        accessorKey: "createdAt",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Date" />
        ),
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {formatShortDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        meta: {
          headerClassName: "w-12 text-right",
          cellClassName: "text-right",
        },
        header: () => null,
        cell: ({ row }) => {
          const r = row.original;
          if (!canManage && !canDelete) return null;
          return (
            <div
              className="flex justify-end"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Review actions"
                    />
                  }
                >
                  <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onClick={() => openEdit(r)}>
                    <Pencil className="mr-2 size-3.5" />
                    View / Respond
                  </DropdownMenuItem>
                  {canManage && r.status !== "resolved" && (
                    <DropdownMenuItem
                      onClick={() => void handleSetStatus(r, "resolved")}
                    >
                      <CheckCircle2 className="mr-2 size-3.5 text-sky-500" />
                      Mark Resolved
                    </DropdownMenuItem>
                  )}
                  {canManage && r.status !== "flagged" && (
                    <DropdownMenuItem
                      onClick={() => void handleSetStatus(r, "flagged")}
                    >
                      <Flag className="mr-2 size-3.5 text-rose-500" />
                      Flag for Follow-up
                    </DropdownMenuItem>
                  )}
                  {canDelete && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => handleDelete(r)}
                      >
                        <Trash2 className="mr-2 size-3.5" />
                        Delete
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [canManage, canDelete, lockedSourceApp, lockedAppConfig, targetInfoMap],
  );

  if (!workspace) return null;

  const hasFilters =
    Boolean(search.trim()) ||
    statusFilter !== "all" ||
    starFilter !== "all" ||
    (!lockedSourceApp && appFilter !== "all");

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title={title}
        description={description}
        actions={
          canRate && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              New Review
            </Button>
          )
        }
      />

      <DataTable
        table={table}
        columns={columns}
        data={paged.reviews}
        totalItems={paged.total}
        isLoading={isTableLoading}
        manualSorting
        onSortingChange={(next) => {
          table.setSorting(next);
          table.setPage(1);
        }}
        enableRowSelection={canDelete}
        getRowId={(r) => String(r.id)}
        onRowClick={openEdit}
        renderBulkActions={(selectedRows, clearSelection) =>
          canDelete ? (
            <Button
              size="sm"
              variant="destructive"
              disabled={bulkBusy}
              onClick={() => handleBulkDelete(selectedRows, clearSelection)}
            >
              <Trash2 className="mr-1.5 size-3.5" />
              Delete ({selectedRows.length})
            </Button>
          ) : null
        }
        search={{
          placeholder: "Search target, title, feedback...",
        }}
        filters={[
          {
            key: "stars",
            placeholder: "All Stars",
            className: "w-32",
            options: [
              { value: "all", label: "All Stars" },
              ...[5, 4, 3, 2, 1].map((s) => ({
                value: String(s),
                label: `${s} Star${s > 1 ? "s" : ""}`,
              })),
            ],
          },
          ...(mode === "all"
            ? [
                {
                  key: "status",
                  placeholder: "All Statuses",
                  options: [
                    { value: "all", label: "All Statuses" },
                    { value: "published", label: "Published" },
                    { value: "flagged", label: "Flagged" },
                    { value: "resolved", label: "Resolved" },
                  ],
                },
              ]
            : []),
          ...(!lockedSourceApp && meta.availableApps.length > 0
            ? [
                {
                  key: "app",
                  placeholder: "All Apps",
                  options: [
                    { value: "all", label: "All Apps" },
                    ...meta.availableApps.map((app) => ({
                      value: app,
                      label: formatReviewAppName(app),
                    })),
                  ],
                },
              ]
            : []),
        ]}
        hasActiveFilters={hasFilters}
        onResetFilters={() => {
          table.reset(
            lockedSourceApp
              ? ["q", "status", "stars", "page"]
              : ["q", "status", "stars", "app", "page"],
          );
        }}
      />
    </div>
  );
}
