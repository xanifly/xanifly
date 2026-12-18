import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Tag, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  DataTable,
  DataTableColumnHeader,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Input,
  toast,
  type ColumnDef,
  type SortingState,
} from "xanos/ui";
import { ProductBrandModel } from "../../db";
import { mapBrandRow, type ProductBrandRow } from "../../lib/productUtils";
import { BrandDrawer } from "../../partials/BrandDrawer";
import { DeleteConfirmDialog } from "../../partials/DeleteConfirmDialog";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { productsPermission } from "../../permission";

export default function ProductBrandsPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const canCreate = productsPermission.has("create");
  const canEdit = productsPermission.has("edit");
  const canDelete = productsPermission.has("delete");

  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 250);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "name", desc: false },
  ]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ProductBrandRow | null>(null);
  const [deleting, setDeleting] = useState<ProductBrandRow | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState<ProductBrandRow[]>([]);
  const [clearBulkRef, setClearBulkRef] = useState<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);

  const sortField = sorting[0]?.id === "status" ? "status" : "name";
  const sortDirection = sorting[0]?.desc ? "desc" : "asc";

  const {
    data: pagedRaw,
    isLoading,
    reload: reloadPaged,
  } = useSync(async () => {
    if (!orgId) {
      return { items: [] as ProductBrandRow[], total: 0, page: 1, pages: 1 };
    }
    const needle = debouncedQuery.trim();
    const paged = await ProductBrandModel.paginate({
      where: needle
        ? {
            organization: orgId,
            OR: [
              { name: { contains: needle } },
              { slug: { contains: needle } },
            ],
          }
        : { organization: orgId },
      order: { [sortField]: sortDirection },
      page,
      perpage: pageSize,
    });
    return {
      items: paged.results.map(mapBrandRow),
      total: paged.total,
      page: paged.page,
      pages: paged.pages,
    };
  }, [orgId, page, pageSize, debouncedQuery, sortField, sortDirection]);

  const pagedBrands = pagedRaw?.items ?? [];
  const totalItems = pagedRaw?.total ?? 0;

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const columns = useMemo<ColumnDef<ProductBrandRow>[]>(() => {
    const cols: ColumnDef<ProductBrandRow>[] = [
      {
        accessorKey: "name",
        meta: { label: "Brand" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Brand" />
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                {item.logo ? (
                  <img
                    src={item.logo}
                    alt={item.name}
                    className="size-full object-cover"
                  />
                ) : (
                  <Tag className="size-3.5 text-muted-foreground" />
                )}
              </div>
              <span className="font-medium">{item.name}</span>
            </div>
          );
        },
      },
      {
        accessorKey: "slug",
        enableSorting: false,
        meta: {
          label: "Slug",
          cellClassName: "font-mono text-xs text-muted-foreground",
        },
        header: "Slug",
      },
      {
        accessorKey: "status",
        meta: { label: "Status" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Status" />
        ),
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === "active" ? "success" : "secondary"
            }
            className="capitalize"
          >
            {row.original.status}
          </Badge>
        ),
      },
    ];

    if (canEdit || canDelete) {
      cols.push({
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        meta: {
          headerClassName: "w-12 text-right",
          cellClassName: "text-right",
        },
        header: () => null,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <RowActionsMenu
              label={item.name}
              editLabel="Edit brand"
              onEdit={
                canEdit
                  ? () => {
                      setEditing(item);
                      setDrawerOpen(true);
                    }
                  : undefined
              }
              onDelete={canDelete ? () => setDeleting(item) : undefined}
            />
          );
        },
      });
    }

    return cols;
  }, [canEdit, canDelete]);

  if (!workspace) return null;

  const handleConfirmDelete = async () => {
    if (deleting) {
      setBusy(true);
      try {
        await ProductBrandModel.delete({ where: { id: deleting.id } });
        toast.add({ title: `${deleting.name} deleted.`, type: "success" });
        setDeleting(null);
        reloadPaged();
      } catch (err) {
        toast.add({
          title: err instanceof Error ? err.message : "Failed to delete brand.",
          type: "error",
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (bulkDeleting.length > 0) {
      const ids = bulkDeleting.map((b) => b.id);
      setBusy(true);
      try {
        await ProductBrandModel.delete({ where: { id: { in: ids } } });
        toast.add({ title: `Deleted ${ids.length} brands.`, type: "success" });
        clearBulkRef?.();
        setBulkDeleting([]);
        setClearBulkRef(null);
        reloadPaged();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete brands.",
          type: "error",
        });
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold tracking-tight">Brands</h1>
          <p className="text-sm text-muted-foreground">
            Manage product brands, labels, and manufacturers.
          </p>
        </div>
        {canCreate && (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditing(null);
              setDrawerOpen(true);
            }}
          >
            <Plus data-icon="inline-start" />
            Add Brand
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={pagedBrands}
        getRowId={(row) => String(row.id)}
        isLoading={isLoading}
        enableRowSelection={canDelete}
        sorting={sorting}
        onSortingChange={(next) => {
          setSorting(next);
          setPage(1);
        }}
        pagination={{
          page,
          pageSize,
          totalItems,
          onPageChange: setPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          },
        }}
        toolbar={
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search brands..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              className="h-8 bg-card pl-8 text-sm"
            />
          </div>
        }
        renderBulkActions={(selectedRows, clearSelection) => (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={() => {
              setBulkDeleting(selectedRows);
              setClearBulkRef(() => clearSelection);
            }}
          >
            <Trash2 data-icon="inline-start" />
            Delete ({selectedRows.length})
          </Button>
        )}
        emptyState={
          <Empty className="border bg-card py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Tag />
              </EmptyMedia>
              <EmptyTitle>
                {totalItems === 0 && !debouncedQuery.trim()
                  ? "No brands yet"
                  : "No matching brands"}
              </EmptyTitle>
              <EmptyDescription>
                Add brands to group and filter items across your catalog.
              </EmptyDescription>
            </EmptyHeader>
            {totalItems === 0 && !debouncedQuery.trim() && canCreate && (
              <EmptyContent>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditing(null);
                    setDrawerOpen(true);
                  }}
                >
                  <Plus data-icon="inline-start" />
                  Add Brand
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      />

      <BrandDrawer
        open={drawerOpen}
        orgId={orgId}
        brand={editing}
        onOpenChange={setDrawerOpen}
        onSaved={() => reloadPaged()}
      />

      <DeleteConfirmDialog
        open={Boolean(deleting) || bulkDeleting.length > 0}
        title={
          deleting
            ? `Delete ${deleting.name}?`
            : `Delete ${bulkDeleting.length} selected brands?`
        }
        description="Products assigned to deleted brands will have no brand."
        busy={busy}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
            setBulkDeleting([]);
            setClearBulkRef(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
