import { useSync } from "xansync";
import { Auth, type AppDrawerComponentProps, type AppDrawerConfig } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import { ProductModel, ProductVariantModel } from "./db";
import {
  EMPTY_PRODUCT_META,
  fetchProductPageMeta,
} from "./lib/catalogData";
import {
  mapProductRow,
  mapVariantRow,
  type ProductAttributeRow,
  type ProductBrandRow,
  type ProductCategoryRow,
  type ProductRow,
  type ProductUnitRow,
  type ProductVariantRow,
} from "./lib/productUtils";
import { AttributeDrawer } from "./partials/AttributeDrawer";
import { BrandDrawer } from "./partials/BrandDrawer";
import { CategoryDrawerContent } from "./partials/CategoryDrawer";
import { ProductDrawer } from "./partials/ProductDrawer";
import { ProductViewDrawer } from "./partials/ProductViewDrawer";
import { UnitDrawer } from "./partials/UnitDrawer";
import { productsPermission } from "./permission";

export type ProductDrawerActionProps = {
  mode?: "create" | "edit" | "duplicate";
  product?: ProductRow | null;
  productId?: number;
  productName?: string;
  variants?: ProductVariantRow[];
  readOnly?: boolean;
};

export type CategoryDrawerActionProps = {
  category?: ProductCategoryRow | null;
  categories?: readonly ProductCategoryRow[];
};

export type BrandDrawerActionProps = {
  brand?: ProductBrandRow | null;
};

export type AttributeDrawerActionProps = {
  attribute?: ProductAttributeRow | null;
};

export type UnitDrawerActionProps = {
  unit?: ProductUnitRow | null;
};

function GlobalProductDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<ProductDrawerActionProps, ProductRow>) {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const metaState = useSync(() => fetchProductPageMeta(orgId), [orgId]);
  const meta = metaState.data ?? EMPTY_PRODUCT_META;

  const lookupState = useSync(async () => {
    if (props.product || !props.productId || !orgId) return null;
    const [prodRaw, varRaw] = await Promise.all([
      ProductModel.findOne({
        where: { id: props.productId, organization: orgId },
      }),
      ProductVariantModel.find({
        where: { product: props.productId, organization: orgId },
        order: { sortOrder: "asc", id: "asc" },
      }),
    ]);
    if (!prodRaw) return null;
    return {
      product: mapProductRow(prodRaw),
      variants: (Array.isArray(varRaw) ? varRaw : []).map(mapVariantRow),
    };
  }, [orgId, props.product?.id, props.productId]);

  const resolvedProduct = props.product ?? lookupState.data?.product ?? null;
  const resolvedVariants =
    props.variants && props.variants.length > 0
      ? props.variants
      : (lookupState.data?.variants ?? []);

  if (!workspace || !user) return null;
  if (props.productId && !resolvedProduct) return null;

  return (
    <ProductDrawer
      open={open}
      mode={props.mode ?? (resolvedProduct ? "edit" : "create")}
      orgId={orgId}
      userId={user.id}
      currency={workspace.org.currency ?? "BDT"}
      product={resolvedProduct}
      variants={resolvedVariants}
      categories={meta.categories}
      brands={meta.brands}
      units={meta.units}
      attributes={meta.attributes}
      readOnly={Boolean(props.readOnly)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={(saved) => {
        success(saved);
      }}
      onMetaCreated={() => {
        void metaState.reload();
      }}
    />
  );
}

function GlobalCategoryDrawer({
  props,
  close,
  success,
}: AppDrawerComponentProps<CategoryDrawerActionProps, ProductCategoryRow>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const metaState = useSync(
    () => (props.categories ? Promise.resolve(null) : fetchProductPageMeta(orgId)),
    [orgId, Boolean(props.categories)],
  );

  if (!workspace) return null;

  return (
    <CategoryDrawerContent
      orgId={orgId}
      category={props.category ?? null}
      categories={props.categories ?? metaState.data?.categories ?? []}
      onClose={close}
      onSaved={(saved) => {
        success(saved);
      }}
    />
  );
}

function GlobalBrandDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<BrandDrawerActionProps, ProductBrandRow>) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  return (
    <BrandDrawer
      open={open}
      orgId={workspace.org.id}
      brand={props.brand ?? null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={(saved) => {
        success(saved);
      }}
    />
  );
}

function GlobalAttributeDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<AttributeDrawerActionProps, ProductAttributeRow>) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  return (
    <AttributeDrawer
      open={open}
      orgId={workspace.org.id}
      attribute={props.attribute ?? null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={(saved) => {
        success(saved);
      }}
    />
  );
}

function GlobalUnitDrawer({
  open,
  props,
  close,
  success,
}: AppDrawerComponentProps<UnitDrawerActionProps, ProductUnitRow>) {
  const workspace = useUserBranchWorkspace();
  if (!workspace) return null;

  return (
    <UnitDrawer
      open={open}
      orgId={workspace.org.id}
      unit={props.unit ?? null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) close();
      }}
      onSaved={(saved) => {
        success(saved);
      }}
    />
  );
}

function GlobalProductViewDrawer({
  props,
  close,
}: AppDrawerComponentProps<ProductDrawerActionProps, ProductRow>) {
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;

  const metaState = useSync(() => fetchProductPageMeta(orgId), [orgId]);
  const meta = metaState.data ?? EMPTY_PRODUCT_META;

  const lookupState = useSync(async () => {
    if (props.product || !orgId) return null;
    let prodRaw: any = null;
    if (props.productId && props.productId > 0) {
      prodRaw = await ProductModel.findOne({
        where: { id: props.productId, organization: orgId },
      });
    } else if (props.productName?.trim()) {
      prodRaw = await ProductModel.findOne({
        where: { name: props.productName.trim(), organization: orgId },
      });
    }
    if (!prodRaw) return null;
    const varRaw = await ProductVariantModel.find({
      where: { product: Number(prodRaw.id), organization: orgId },
      order: { sortOrder: "asc", id: "asc" },
    });
    return {
      product: mapProductRow(prodRaw),
      variants: (Array.isArray(varRaw) ? varRaw : []).map(mapVariantRow),
    };
  }, [orgId, props.product?.id, props.productId, props.productName]);

  if (!workspace) return null;

  const resolvedProduct = props.product ?? lookupState.data?.product ?? null;
  const resolvedVariants =
    props.variants && props.variants.length > 0
      ? props.variants
      : (lookupState.data?.variants ?? []);
  const loading = !props.product && Boolean(lookupState.isLoading);

  return (
    <ProductViewDrawer
      loading={loading}
      product={resolvedProduct}
      variants={resolvedVariants}
      categories={meta.categories}
      brands={meta.brands}
      units={meta.units}
      currency={workspace.org.currency ?? "BDT"}
      canEdit={productsPermission.has("edit")}
      onClose={close}
    />
  );
}

export const productDrawers: Record<string, AppDrawerConfig<any, any>> = {
  create: {
    title: "Add Product",
    description: "Fill in product details, pricing, or configure variants.",
    size: "lg",
    permission: "create",
    component: (ctx) => (
      <GlobalProductDrawer
        {...ctx}
        props={{ ...ctx.props, mode: "create" }}
      />
    ),
  },
  edit: {
    title: "Edit Product",
    description: "Fill in product details, pricing, or configure variants.",
    size: "lg",
    permission: "edit",
    component: (ctx) => (
      <GlobalProductDrawer
        {...ctx}
        props={{ ...ctx.props, mode: "edit" }}
      />
    ),
  },
  view: {
    title: "Product Details",
    description: "View product details, pricing, and variants.",
    size: "lg",
    component: GlobalProductViewDrawer,
  },
  category: {
    title: "Category",
    description: "Group products under clear categories and parent collections.",
    size: "md",
    permission: "create",
    component: GlobalCategoryDrawer,
  },
  brand: {
    title: "Brand",
    description: "Manage manufacturers, labels, and product brands.",
    size: "md",
    permission: "create",
    component: GlobalBrandDrawer,
  },
  attribute: {
    title: "Attribute",
    description:
      "Save reusable variant options and preset values for fast product creation.",
    size: "md",
    permission: "create",
    component: GlobalAttributeDrawer,
  },
  unit: {
    title: "Unit",
    description: "Define measurement units such as pcs, kg, box, or liter.",
    size: "md",
    permission: "create",
    component: GlobalUnitDrawer,
  },
};
