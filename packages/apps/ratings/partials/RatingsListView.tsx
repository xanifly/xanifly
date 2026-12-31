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
import { Auth, Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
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
import { type ColumnDef, type SortingState } from "@tanstack/react-table";
import { type RatingStatus } from "../db";
import {
  EMPTY_PAGINATED_RATINGS,
  EMPTY_RATINGS_META,
  fetchPaginatedRatings,
  fetchRatingsMeta,
  type RatingSortField,
  type RatingsViewMode,
} from "../lib/ratingData";
import { Ratings } from "../lib/ratings";
import {
  RATING_STATUS_META,
  formatRatingAppName,
  formatShortDate,
} from "../lib/ratingsUtils";
import { ratingsPermission } from "../permission";

interface RatingsListViewProps {
  mode: RatingsViewMode;
  title: string;
  description: string;
  initialAppFilter?: string;
  lockedSourceApp?: string;
}

export function RatingsListView({
  mode,
  title,
  description,
  initialAppFilter,
  lockedSourceApp,
}: RatingsListViewProps) {
  const workspace = useUserBranchWorkspace();
  const currentUserId = Auth.data()?.id ?? 0;
  const orgId = workspace?.org.id ?? 0;
  const canRate = ratingsPermission.has("rate") || ratingsPermission.has("manage");
  const canManage = ratingsPermission.has("manage");
  const canViewAll = ratingsPermission.has("view_all") || canManage;
  const canDelete = ratingsPermission.has("delete");
  const scopeToMine = !canViewAll;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [starFilter, setStarFilter] = useState<string>("all");
  const [appFilter, setAppFilter] = useState<string>(
    lockedSourceApp ?? initialAppFilter ?? "all",
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const sortField: RatingSortField = (() => {
    const first = sorting[0];
    if (!first) return "id";
    if (
      first.id === "rating" ||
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
    isLoading: isMetaLoading,
    reload: reloadMeta,
  } = useSync(
    () => fetchRatingsMeta({ orgId, currentUserId, scopeToMine }),
    [orgId, currentUserId, scopeToMine],
  );

  const {
    data: pagedRaw,
    isLoading: isPageLoading,
    reload: reloadRatings,
  } = useSync(
    () =>
      fetchPaginatedRatings({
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
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const meta = metaRaw ?? EMPTY_RATINGS_META;
  const paged = pagedRaw ?? EMPTY_PAGINATED_RATINGS;
  const isInitialMetaLoading = isMetaLoading && !metaRaw;
  const isTableLoading = isPageLoading && !pagedRaw;

  const reloadAll = () => {
    void reloadMeta();
    void reloadRatings();
  };

  const openCreate = () => {
    Drawer.open(
      "ratings:rate",
      {
        rating: null,
        sourceApp: "ratings",
        onChanged: reloadAll,
      },
      { title: "Submit Rating", onSuccess: reloadAll },
    );
  };

  const openEdit = (rating: any) => {
    Drawer.open(
      "ratings:rate",
      { rating, onChanged: reloadAll },
      { title: rating?.title || "Rating Details", onSuccess: reloadAll },
    );
  };

  const handleSetStatus = async (rating: any, nextStatus: RatingStatus) => {
    await Ratings.setStatus(Number(rating.id), nextStatus);
    toast.add({
      title: `Marked as ${RATING_STATUS_META[nextStatus].label}.`,
      type: "success",
    });
    reloadAll();
  };

  const handleDelete = (rating: any) => {
    void Confirm.danger({
      title: "Delete this rating?",
      description: "This rating and its feedback will be permanently removed.",
      onConfirm: async () => {
        await Ratings.delete(Number(rating.id));
        toast.add({ title: "Rating deleted.", type: "success" });
        reloadAll();
      },
    });
  };

  const handleBulkDelete = (rows: any[], clearSelection: () => void) => {
    const ids = rows.map((r) => Number(r.id)).filter((id) => id > 0);
    if (ids.length === 0) return;
    void Confirm.danger({
      title: `Delete ${ids.length} selected rating(s)?`,
      description: "Selected ratings will be permanently removed.",
      onConfirm: async () => {
        setBulkBusy(true);
        try {
          await Ratings.bulkDelete(ids);
          toast.add({
            title: `${ids.length} rating(s) deleted.`,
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
        accessorKey: "rating",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Score" />
        ),
        cell: ({ row }) => {
          const score = Number(row.original.rating ?? 0);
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
          return (
            <div className="max-w-md min-w-44">
              <div className="truncate text-xs font-medium">
                {r.title || r.entityName || "Rating"}
              </div>
              {r.comment && (
                <div className="line-clamp-1 text-[11px] text-muted-foreground">
                  {r.comment}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "target",
        header: "Source / Target",
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px]">
                  {formatRatingAppName(r.sourceApp)}
                </Badge>
                {r.entityType && (
                  <span className="text-[11px] text-muted-foreground capitalize">
                    {r.entityType}
                  </span>
                )}
              </div>
              {r.entityName && (
                <span className="truncate text-xs font-medium">
                  {r.entityName}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: "ratedBy",
        header: "Rated By",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.ratedByName || "User"}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => {
          const st = row.original.status as RatingStatus;
          const stMeta = RATING_STATUS_META[st];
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
                      aria-label="Rating actions"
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
    [canManage, canDelete],
  );

  if (!workspace) return null;

  const hasFilters =
    Boolean(search.trim()) ||
    statusFilter !== "all" ||
    starFilter !== "all" ||
    appFilter !== "all";

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title={title}
        description={description}
        actions={
          canRate && (
            <Button size="sm" onClick={openCreate}>
              <Plus className="mr-1.5 size-4" />
              New Rating
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={paged.ratings}
        isLoading={isTableLoading}
        manualSorting
        sorting={sorting}
        onSortingChange={(next) => {
          setSorting(next);
          setPage(1);
        }}
        enableRowSelection={canDelete}
        getRowId={(r) => String(r.id)}
        onRowClick={openEdit}
        pagination={{
          page,
          pageSize,
          totalItems: paged.total,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
        }}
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
          value: search,
          onChange: (v) => {
            setSearch(v);
            setPage(1);
          },
          placeholder: "Search target, title, feedback...",
        }}
        filters={[
          {
            key: "stars",
            value: starFilter,
            onChange: (v) => {
              setStarFilter(v);
              setPage(1);
            },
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
                  value: statusFilter,
                  onChange: (v: string) => {
                    setStatusFilter(v);
                    setPage(1);
                  },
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
                  value: appFilter,
                  onChange: (v: string) => {
                    setAppFilter(v);
                    setPage(1);
                  },
                  placeholder: "All Apps",
                  options: [
                    { value: "all", label: "All Apps" },
                    ...meta.availableApps.map((app) => ({
                      value: app,
                      label: formatRatingAppName(app),
                    })),
                  ],
                },
              ]
            : []),
        ]}
        hasActiveFilters={hasFilters}
        onResetFilters={() => {
          setSearch("");
          setStatusFilter("all");
          setStarFilter("all");
          setAppFilter("all");
          setPage(1);
        }}
      />
    </div>
  );
}
