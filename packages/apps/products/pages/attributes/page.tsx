import { useEffect, useMemo, useState } from "react";
import {
  Loader2,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Trash2,
} from "lucide-react";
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
import { ProductAttributeModel } from "../../db";
import {
  mapAttributeRow,
  slugify,
  type ProductAttributeRow,
} from "../../lib/productUtils";
import { AttributeDrawer } from "../../partials/AttributeDrawer";
import { DeleteConfirmDialog } from "../../partials/DeleteConfirmDialog";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { productsPermission } from "../../permission";

const COMMON_ATTRIBUTES = [
  { name: "Size", values: ["XS", "S", "M", "L", "XL", "XXL"] },
  {
    name: "Color",
    values: ["Black", "White", "Navy", "Grey", "Olive", "Red"],
  },
  { name: "Material", values: ["Cotton", "Linen", "Polyester", "Wool"] },
  { name: "Storage", values: ["64GB", "128GB", "256GB", "512GB"] },
  { name: "Pack Size", values: ["Single", "2-Pack", "5-Pack", "Box of 12"] },
];

export default function ProductAttributesPage() {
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
  const [editing, setEditing] = useState<ProductAttributeRow | null>(null);
  const [deleting, setDeleting] = useState<ProductAttributeRow | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState<ProductAttributeRow[]>([]);
  const [clearBulkRef, setClearBulkRef] = useState<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const sortField = sorting[0]?.id === "status" ? "status" : "name";
  const sortDirection = sorting[0]?.desc ? "desc" : "asc";

  const {
    data: pagedRaw,
    isLoading,
    reload: reloadPaged,
  } = useSync(async () => {
    if (!orgId) {
      return {
        items: [] as ProductAttributeRow[],
        total: 0,
        page: 1,
        pages: 1,
      };
    }
    const needle = debouncedQuery.trim();
    const paged = await ProductAttributeModel.paginate({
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
      items: paged.results.map(mapAttributeRow),
      total: paged.total,
      page: paged.page,
      pages: paged.pages,
    };
  }, [orgId, page, pageSize, debouncedQuery, sortField, sortDirection]);

  const pagedAttributes = pagedRaw?.items ?? [];
  const totalItems = pagedRaw?.total ?? 0;

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const columns = useMemo<ColumnDef<ProductAttributeRow>[]>(() => {
    const cols: ColumnDef<ProductAttributeRow>[] = [
      {
        accessorKey: "name",
        meta: { label: "Attribute" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Attribute" />
        ),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.name}</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              {row.original.slug}
            </span>
          </div>
        ),
      },
      {
        id: "values",
        enableSorting: false,
        meta: { label: "Values" },
        header: "Values",
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex flex-wrap gap-1.5">
              {item.values.slice(0, 6).map((val, idx) => (
                <Badge
                  key={`${val}-${idx}`}
                  variant="secondary"
                  className="text-xs font-normal"
                >
                  {val}
                </Badge>
              ))}
              {item.values.length > 6 && (
                <Badge
                  variant="outline"
                  className="text-xs font-normal text-muted-foreground"
                >
                  +{item.values.length - 6} more
                </Badge>
              )}
              {item.values.length === 0 && (
                <span className="text-xs text-muted-foreground">No values</span>
              )}
            </div>
          );
        },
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
              editLabel="Edit attribute"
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

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      for (const preset of COMMON_ATTRIBUTES) {
        await ProductAttributeModel.create({
          data: {
            organization: orgId,
            name: preset.name,
            slug: slugify(preset.name),
            values: preset.values,
            status: "active",
          },
        });
      }
      toast.add({ title: "Common attributes added.", type: "success" });
      reloadPaged();
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to load attributes.",
        type: "error",
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleting) {
      setBusy(true);
      try {
        await ProductAttributeModel.delete({ where: { id: deleting.id } });
        toast.add({ title: `${deleting.name} deleted.`, type: "success" });
        setDeleting(null);
        reloadPaged();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete attribute.",
          type: "error",
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (bulkDeleting.length > 0) {
      const ids = bulkDeleting.map((a) => a.id);
      setBusy(true);
      try {
        await ProductAttributeModel.delete({ where: { id: { in: ids } } });
        toast.add({
          title: `Deleted ${ids.length} attributes.`,
          type: "success",
        });
        clearBulkRef?.();
        setBulkDeleting([]);
        setClearBulkRef(null);
        reloadPaged();
      } catch (err) {
        toast.add({
          title:
            err instanceof Error ? err.message : "Failed to delete attributes.",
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
          <h1 className="text-lg font-semibold tracking-tight">Attributes</h1>
          <p className="text-sm text-muted-foreground">
            Define reusable variant options like Size, Color, and Material with
            preset values.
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
            Add Attribute
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={pagedAttributes}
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
              placeholder="Search attributes..."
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
                <Sliders />
              </EmptyMedia>
              <EmptyTitle>
                {totalItems === 0 && !debouncedQuery.trim()
                  ? "No attributes yet"
                  : "No matching attributes"}
              </EmptyTitle>
              <EmptyDescription>
                Save common attributes like Size and Color so you can pick them
                in one click when adding product variants.
              </EmptyDescription>
            </EmptyHeader>
            {totalItems === 0 && !debouncedQuery.trim() && canCreate && (
              <EmptyContent className="flex flex-row justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={seeding}
                  onClick={() => void handleSeedDefaults()}
                >
                  {seeding ? (
                    <Loader2
                      data-icon="inline-start"
                      className="animate-spin"
                    />
                  ) : (
                    <Sparkles data-icon="inline-start" />
                  )}
                  Load Common Attributes
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditing(null);
                    setDrawerOpen(true);
                  }}
                >
                  <Plus data-icon="inline-start" />
                  Add Attribute
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      />

      <AttributeDrawer
        open={drawerOpen}
        orgId={orgId}
        attribute={editing}
        onOpenChange={setDrawerOpen}
        onSaved={() => reloadPaged()}
      />

      <DeleteConfirmDialog
        open={Boolean(deleting) || bulkDeleting.length > 0}
        title={
          deleting
            ? `Delete ${deleting.name}?`
            : `Delete ${bulkDeleting.length} selected attributes?`
        }
        description="Existing products that already copied these options will not be affected."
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
