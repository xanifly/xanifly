import { useState } from "react";
import { Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { useSync } from "xansync";
import { Confirm, Drawer } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Badge,
  Button,
  Card,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  SectionPageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  toast,
} from "xanos/ui";
import { FinanceCategoryModel, type FinanceCategoryType } from "../../db";
import { getFinanceCategoryIcon } from "../../lib/categoryIcons";
import { fetchFinanceMeta } from "../../lib/financeData";
import type { FinanceCategoryRow } from "../../lib/financeUtils";
import { financePermission } from "../../permission";

export default function FinanceCategoriesPage() {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const canEdit = financePermission.has("edit");
  const canDelete = financePermission.has("delete");

  const [tab, setTab] = useState<"all" | FinanceCategoryType>("all");

  const metaState = useSync(() => fetchFinanceMeta(orgId), [orgId]);
  const allCategories = metaState.data?.categories ?? [];
  const categories =
    tab === "all" ? allCategories : allCategories.filter((c) => c.type === tab);

  if (!workspace) return null;

  const openCategory = (
    category: FinanceCategoryRow | null,
    defaultType: FinanceCategoryType = tab === "income" ? "income" : "expense",
  ) => {
    Drawer.open(
      "finance:category",
      { category, defaultType },
      {
        title: category ? `Edit ${category.name}` : "New Category",
        onSuccess: () => void metaState.reload(),
      },
    );
  };

  const handleDelete = async (cat: FinanceCategoryRow) => {
    await Confirm.danger({
      title: `Delete ${cat.name}?`,
      description:
        "Existing transactions in this category will become uncategorized.",
      onConfirm: async () => {
        await FinanceCategoryModel.delete({ where: { id: cat.id } });
        toast.add({ title: `${cat.name} deleted.`, type: "success" });
        await metaState.reload();
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionPageHeader
        title="Categories"
        description="Manage income and expense categories in one place"
        actions={
          canEdit && (
            <Button size="sm" onClick={() => openCategory(null)}>
              <Plus className="mr-1.5 size-4" />
              New Category
            </Button>
          )
        }
      />

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "all" | FinanceCategoryType)}
      >
        <TabsList>
          <TabsTrigger value="all">All ({allCategories.length})</TabsTrigger>
          <TabsTrigger value="expense">
            Expense ({allCategories.filter((c) => c.type === "expense").length})
          </TabsTrigger>
          <TabsTrigger value="income">
            Income ({allCategories.filter((c) => c.type === "income").length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {metaState.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-12 rounded-lg" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <Empty className="border bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Tag />
            </EmptyMedia>
            <EmptyTitle>No categories found</EmptyTitle>
            <EmptyDescription>
              Create a category to classify your income and expenses.
            </EmptyDescription>
          </EmptyHeader>
          {canEdit && (
            <EmptyContent>
              <Button size="sm" onClick={() => openCategory(null)}>
                <Plus className="mr-1.5 size-4" />
                New Category
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <Card className="gap-0 overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Category</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                {(canEdit || canDelete) && (
                  <TableHead className="w-24 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((cat) => {
                const CatIcon = getFinanceCategoryIcon(cat.icon);
                const tint = cat.color ?? "#6b7280";
                return (
                <TableRow key={cat.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex size-7 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: `${tint}1a`,
                          color: tint,
                        }}
                      >
                        <CatIcon className="size-3.5" />
                      </span>
                      <span className="font-medium">{cat.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        cat.type === "income" ? "default" : "destructive"
                      }
                      className="text-[10px] capitalize"
                    >
                      {cat.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        cat.status === "active" ? "secondary" : "outline"
                      }
                      className="text-[10px] capitalize"
                    >
                      {cat.status}
                    </Badge>
                  </TableCell>
                  {(canEdit || canDelete) && (
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => openCategory(cat, cat.type)}
                            aria-label={`Edit ${cat.name}`}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => void handleDelete(cat)}
                            aria-label={`Delete ${cat.name}`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
