import { useEffect, useMemo, useState } from "react";
import {
  Loader2,
  Plus,
  Scale,
  Search,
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
import { ProductUnitModel } from "../../db";
import { mapUnitRow, type ProductUnitRow } from "../../lib/productUtils";
import { useDebouncedValue } from "../../lib/useDebouncedValue";
import { DeleteConfirmDialog } from "../../partials/DeleteConfirmDialog";
import { RowActionsMenu } from "../../partials/RowActionsMenu";
import { UnitDrawer } from "../../partials/UnitDrawer";
import { productsPermission } from "../../permission";

const COMMON_UNITS = [
  { name: "Piece", shortName: "pcs", allowDecimal: false },
  { name: "Kilogram", shortName: "kg", allowDecimal: true },
  { name: "Gram", shortName: "g", allowDecimal: true },
  { name: "Box", shortName: "box", allowDecimal: false },
  { name: "Liter", shortName: "L", allowDecimal: true },
  { name: "Dozen", shortName: "doz", allowDecimal: false },
];

export default function ProductUnitsPage() {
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
  const [editing, setEditing] = useState<ProductUnitRow | null>(null);
  const [deleting, setDeleting] = useState<ProductUnitRow | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState<ProductUnitRow[]>([]);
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
      return { items: [] as ProductUnitRow[], total: 0, page: 1, pages: 1 };
    }
    const needle = debouncedQuery.trim();
    const paged = await ProductUnitModel.paginate({
      where: needle
        ? {
            organization: orgId,
            OR: [
              { name: { contains: needle } },
              { shortName: { contains: needle } },
            ],
          }
        : { organization: orgId },
      order: { [sortField]: sortDirection },
      page,
      perpage: pageSize,
    });
    return {
      items: paged.results.map(mapUnitRow),
      total: paged.total,
      page: paged.page,
      pages: paged.pages,
    };
  }, [orgId, page, pageSize, debouncedQuery, sortField, sortDirection]);

  const pagedUnits = pagedRaw?.items ?? [];
  const totalItems = pagedRaw?.total ?? 0;

  useEffect(() => {
    if (pagedRaw && page > pagedRaw.pages) {
      setPage(Math.max(1, pagedRaw.pages));
    }
  }, [pagedRaw, page]);

  const columns = useMemo<ColumnDef<ProductUnitRow>[]>(() => {
    const cols: ColumnDef<ProductUnitRow>[] = [
      {
        accessorKey: "name",
        meta: { label: "Name", cellClassName: "font-medium" },
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title="Name" />
        ),
      },
      {
        accessorKey: "shortName",
        enableSorting: false,
        meta: {
          label: "Short Code",
          cellClassName: "font-mono text-xs text-muted-foreground",
        },
        header: "Short Code",
      },
      {
        id: "allowDecimal",
        enableSorting: false,
        meta: { label: "Decimals" },
        header: "Decimals",
        cell: ({ row }) => (
          <Badge variant="outline" className="text-xs font-normal">
            {row.original.allowDecimal ? "Allowed" : "Whole numbers"}
          </Badge>
        ),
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
              editLabel="Edit unit"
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
      for (const preset of COMMON_UNITS) {
        await ProductUnitModel.create({
          data: {
            organization: orgId,
            name: preset.name,
            shortName: preset.shortName,
            allowDecimal: preset.allowDecimal,
            status: "active",
          },
        });
      }
      toast.add({ title: "Common units added.", type: "success" });
      reloadPaged();
    } catch (err) {
      toast.add({
        title: err instanceof Error ? err.message : "Failed to add units.",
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
        await ProductUnitModel.delete({ where: { id: deleting.id } });
        toast.add({ title: `${deleting.name} deleted.`, type: "success" });
        setDeleting(null);
        reloadPaged();
      } catch (err) {
        toast.add({
          title: err instanceof Error ? err.message : "Failed to delete unit.",
          type: "error",
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (bulkDeleting.length > 0) {
      const ids = bulkDeleting.map((u) => u.id);
      setBusy(true);
      try {
        await ProductUnitModel.delete({ where: { id: { in: ids } } });
        toast.add({ title: `Deleted ${ids.length} units.`, type: "success" });
        clearBulkRef?.();
        setBulkDeleting([]);
        setClearBulkRef(null);
        reloadPaged();
      } catch (err) {
        toast.add({
          title: err instanceof Error ? err.message : "Failed to delete units.",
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
          <h1 className="text-lg font-semibold tracking-tight">Units</h1>
          <p className="text-sm text-muted-foreground">
            Manage measurement units such as pcs, kg, box, and liter.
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
            Add Unit
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={pagedUnits}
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
              placeholder="Search units..."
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
                <Scale />
              </EmptyMedia>
              <EmptyTitle>
                {totalItems === 0 && !debouncedQuery.trim()
                  ? "No units yet"
                  : "No matching units"}
              </EmptyTitle>
              <EmptyDescription>
                Create measurement units or load common presets (pcs, kg, box).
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
                  Load Common Units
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
                  Add Unit
                </Button>
              </EmptyContent>
            )}
          </Empty>
        }
      />

      <UnitDrawer
        open={drawerOpen}
        orgId={orgId}
        unit={editing}
        onOpenChange={setDrawerOpen}
        onSaved={() => reloadPaged()}
      />

      <DeleteConfirmDialog
        open={Boolean(deleting) || bulkDeleting.length > 0}
        title={
          deleting
            ? `Delete ${deleting.name}?`
            : `Delete ${bulkDeleting.length} selected units?`
        }
        description="Products using deleted units will revert to the default unit."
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
