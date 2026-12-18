import { useEffect, useMemo, useState } from "react";
import { FolderTree, Plus, Search, Trash2 } from "lucide-react";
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
  SectionPageHeader,
  toast,
  type ColumnDef,
  type SortingState,
} from "xanos/ui";
import { ProductCategoryModel } from "../../db";
import {
  mapCategoryRow,
  type ProductCategoryRow,
} from "../../lib/productUtils";
import { CategoryDrawer } from "../../partials/CategoryDrawer";
import { DeleteConfirmDialog } from "../../partials/DeleteConfirmDialog";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { productsPermission } from "../../permission";

export default function ProductCategoriesPage() {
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
  const [editing, setEditing] = useState<ProductCategoryRow | null>(null);
  const [deleting, setDeleting] = useState<ProductCategoryRow | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState<ProductCategoryRow[]>([]);
  const [clearBulkRef, setClearBulkRef] = useState<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);

  const sortField = sorting[0]?.id === "status" ? "status" : "name";
  const sortDirection = sorting[0]?.desc ? "desc" : "asc";

  const { data: allCategoriesRaw, reload: reloadAllCategories } = useSync(
    async (): Promise<ProductCategoryRow[]> => {
      if (!orgId) return [];
      const rows = await ProductCategoryModel.find({
        where: { organization: orgId },
        order: { name: "asc" },
      });
      return rows.map(mapCategoryRow);
    },
    [orgId],
  );

  const {
    data: pagedRaw,
    isLoading,
    reload: reloadPaged,
  } = useSync(async () => {
    if (!orgId) {
      return {
        items: [] as ProductCategoryRow[],
        total: 0,
        page: 1,
        pages: 1,
      };
    }
    const needle = debouncedQuery.trim();
    const paged = await ProductCategoryModel.paginate({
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
      items: paged.results.map(mapCategoryRow),
      total: paged.total,
      page: paged.page,
      pages: paged.pages,
    };
  }, [orgId, page, pageSize, debouncedQuery, sortField, sortDirection]);

  const categories = allCategoriesRaw ?? [];
  const pagedCategories = pagedRaw?.items ?? [];
  const totalItems = pagedRaw?.total ?? 0;

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const columns = useMemo<ColumnDef<ProductCategoryRow>[]>(() => {
    const cols: ColumnDef<ProductCategoryRow>[] = [
      {
        accessorKey: "name",
        meta: { label: "Name" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Name" />
        ),
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="size-full object-cover"
                  />
                ) : (
                  <FolderTree className="size-3.5 text-muted-foreground" />
                )}
              </div>
              <span className="font-medium">{item.name}</span>
            </div>
          );
        },
      },
      {
        id: "parent",
        enableSorting: false,
        meta: {
          label: "Parent",
          cellClassName: "text-xs text-muted-foreground",
        },
        header: "Parent",
        cell: ({ row }) => {
          const parent = row.original.parentId
            ? categoryMap.get(row.original.parentId)
            : null;
          return parent ? parent.name : "—";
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
              editLabel="Edit category"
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
  }, [categoryMap, canEdit, canDelete]);

  if (!workspace) return null;

  const handleSaved = () => {
    reloadAllCategories();
    reloadPaged();
  };

  const handleConfirmDelete = async () => {
    if (deleting) {
      setBusy(true);
      try {
        await ProductCategoryModel.delete({ where: { id: deleting.id } });
        toast.add({ title: `${deleting.name} deleted.`, type: "success" });
        setDeleting(null);
        reloadAllCategories();
        reloadPaged();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete category.",
          type: "error",
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (bulkDeleting.length > 0) {
      const ids = bulkDeleting.map((c) => c.id);
      setBusy(true);
      try {
        await ProductCategoryModel.delete({ where: { id: { in: ids } } });
        toast.add({
          title: `Deleted ${ids.length} categories.`,
          type: "success",
        });
        clearBulkRef?.();
        setBulkDeleting([]);
        setClearBulkRef(null);
        reloadAllCategories();
        reloadPaged();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete categories.",
          type: "error",
        });
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <SectionPageHeader
        title="Categories"
        description="Organize products into categories and nested subcategories."
        actions={
          canCreate ? (
            <Button
              type="button"
              size="sm"
              responsiveIcon
              aria-label="Add Category"
              title="Add Category"
              onClick={() => {
                setEditing(null);
                setDrawerOpen(true);
              }}
            >
              <Plus data-icon="inline-start" />
              <span className="hidden sm:inline">Add Category</span>
            </Button>
          ) : undefined
        }
      />

      <DataTable
        columns={columns}
        data={pagedCategories}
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
              placeholder="Search categories..."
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
                <FolderTree />
              </EmptyMedia>
              <EmptyTitle>
                {categories.length === 0
                  ? "No categories yet"
                  : "No matching categories"}
              </EmptyTitle>
              <EmptyDescription>
                Create product categories to structure your catalog.
              </EmptyDescription>
            </EmptyHeader>
            {categories.length === 0 && canCreate && (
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
                  Add Category
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      />

      <CategoryDrawer
        open={drawerOpen}
        orgId={orgId}
        category={editing}
        categories={categories}
        onOpenChange={setDrawerOpen}
        onSaved={handleSaved}
      />

      <DeleteConfirmDialog
        open={Boolean(deleting) || bulkDeleting.length > 0}
        title={
          deleting
            ? `Delete ${deleting.name}?`
            : `Delete ${bulkDeleting.length} selected categories?`
        }
        description="Products using deleted categories will become uncategorized."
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
