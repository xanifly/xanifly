import { Package, Plus } from "lucide-react";
import { useStore } from "react-rock";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { perm } from "@/lib/permissions";
import { workspaceStore } from "@/stores/workspaceStore";

export default function ProductsPage() {
  useStore(workspaceStore);
  const canCreate = perm.has("products:create");
  const canEdit = perm.has("products:edit");
  const canDelete = perm.has("products:delete");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Products</h2>
          <p className="text-xs text-muted-foreground">
            Manage products for your active organization and branch.
          </p>
        </div>
        {canCreate && (
          <Button type="button" className="gap-1.5">
            <Plus className="size-4" />
            Add Product
          </Button>
        )}
      </div>

      <Card className="shadow-none">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-md border bg-muted text-foreground">
              <Package className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base">Product Catalog</CardTitle>
              <CardDescription>
                Protected by <code>apps/products/middleware.ts</code> using{" "}
                <code>perm.guard()</code>.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">products:view</Badge>
          {canCreate && <Badge variant="outline">products:create</Badge>}
          {canEdit && <Badge variant="outline">products:edit</Badge>}
          {canDelete && <Badge variant="outline">products:delete</Badge>}
        </CardContent>
      </Card>
    </div>
  );
}
