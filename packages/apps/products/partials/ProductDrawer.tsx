import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  ImageIcon,
  Layers,
  Loader2,
  Plus,
  Printer,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import {
  InventoryMovementModel,
  InventoryStockModel,
} from "@xanos/inventory/db";
import { inventoryPermission } from "@xanos/inventory/permission";
import { SupplierLinkModel, SupplierModel } from "@xanos/suppliers/db";
import {
  WarrantyModel,
  type WarrantyType,
  type WarrantyUnit,
} from "@xanos/warranty/db";
import { useSync } from "xansync";
import { navigate } from "xanix";
import { Drawer, extractRelationId, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Label,
  RichTextEditor,
  ScrollArea,
  stripHtml,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "xanos/ui";
import {
  ProductAttributeModel,
  ProductModel,
  ProductVariantModel,
  type ProductOptionGroup,
  type ProductVariantOptionValue,
} from "../db";
import {
  DEFAULT_PRODUCT_SETTINGS,
  getProductSettings,
} from "../lib/productSettings";
import {
  buildVariantCombinations,
  computeDiscountPct,
  computeVariantMargin,
  formatMoney,
  generateBarcode,
  generateSku,
  mapAttributeRow,
  mapProductRow,
  mapVariantRow,
  slugify,
  unwrapMutationRow,
  type ProductAttributeRow,
  type ProductBrandRow,
  type ProductCategoryRow,
  type ProductRow,
  type ProductUnitRow,
  type ProductVariantRow,
} from "../lib/productUtils";
import { productsPermission } from "../permission";
import { ImageUploadField } from "./ImageUploadField";

type DraftVariant = {
  localKey: string;
  id?: number;
  title: string;
  optionValues: ProductVariantOptionValue[];
  sku: string;
  barcode: string;
  costPrice: string;
  sellingPrice: string;
  regularPrice: string;
  weight: string;
  openingQty: string;
  reorderPoint: string;
  binLocation: string;
  image: string | null;
  imageFile: File | null;
  removeImage: boolean;
  isDefault: boolean;
  status: "active" | "inactive";
};

function makeEmptyVariant(
  overrides: Partial<DraftVariant> = {},
): DraftVariant {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: "Default",
    optionValues: [],
    sku: "",
    barcode: "",
    costPrice: "0",
    sellingPrice: "0",
    regularPrice: "",
    weight: "",
    openingQty: "",
    reorderPoint: "5",
    binLocation: "",
    image: null,
    imageFile: null,
    removeImage: false,
    isDefault: false,
    status: "active",
    ...overrides,
  };
}

function fromVariantRow(v: ProductVariantRow): DraftVariant {
  return {
    localKey: `existing-${v.id}`,
    id: v.id,
    title: v.title,
    optionValues: v.optionValues,
    sku: v.sku ?? "",
    barcode: v.barcode ?? "",
    costPrice: String(v.costPrice ?? 0),
    sellingPrice: String(v.sellingPrice ?? 0),
    regularPrice:
      v.regularPrice !== null && v.regularPrice !== undefined
        ? String(v.regularPrice)
        : "",
    weight:
      v.weight !== null && v.weight !== undefined ? String(v.weight) : "",
    openingQty: "",
    reorderPoint: "5",
    binLocation: "",
    image: v.image ?? null,
    imageFile: null,
    removeImage: false,
    isDefault: v.isDefault,
    status: v.status,
  };
}

function VariantMiniThumb({
  imageUrl,
  file,
  removed,
  alt,
}: {
  imageUrl: string | null;
  file: File | null;
  removed: boolean;
  alt: string;
}) {
  const [objUrl, setObjUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setObjUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setObjUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const preview = objUrl ?? (!removed ? imageUrl : null);

  return (
    <div className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded border bg-muted/40">
      {preview ? (
        <img src={preview} alt={alt} className="size-full object-cover" />
      ) : (
        <ImageIcon className="size-3 text-muted-foreground/70" />
      )}
    </div>
  );
}

function parseNonNegNumber(raw: string, fallback = 0): number {
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

function parseOptionalNonNegNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

/** Shared Product Type select field used in both single-product and variant modes. */
function ProductTypeSelectField({
  value,
  onChange,
}: {
  value: "physical" | "digital" | "service";
  onChange: (value: "physical" | "digital" | "service") => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>Product Type</Label>
      <Select
        value={value}
        onValueChange={(v) =>
          onChange(v === "digital" || v === "service" ? v : "physical")
        }
      >
        <SelectTrigger className="w-full">
          <SelectValue>
            {value === "digital"
              ? "Digital Product"
              : value === "service"
                ? "Service"
                : "Physical"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="physical">Physical</SelectItem>
          <SelectItem value="digital">Digital Product</SelectItem>
          <SelectItem value="service">Service</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

/** Shared Stock Branch select field used in single-product and variant modes. */
function StockBranchSelectField({
  value,
  branches,
  label = "Branch",
  labelClassName,
  onChange,
}: {
  value: string;
  branches: ReadonlyArray<{ id: number; name: string }>;
  label?: string;
  labelClassName?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label className={labelClassName}>{label}</Label>
      <Select value={value} onValueChange={(v) => onChange(v ?? "")}>
        <SelectTrigger className="w-full">
          <SelectValue>
            {branches.find((b) => String(b.id) === value)?.name ??
              "Select branch"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {branches.map((b) => (
            <SelectItem key={b.id} value={String(b.id)}>
              {b.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Flat single-line profit, margin, markup, and discount preview under price inputs. */
function VariantMarginLine({
  cost,
  selling,
  regular,
  currency,
}: {
  cost: string;
  selling: string;
  regular: string;
  currency: string;
}) {
  const cp = Number(cost || "0");
  const sp = Number(selling || "0");
  const rp = regular.trim() ? Number(regular) : null;

  if (!Number.isFinite(cp) || !Number.isFinite(sp) || (cp <= 0 && sp <= 0)) {
    return null;
  }

  const { profit, marginPct, markupPct } = computeVariantMargin(cp, sp);
  const discountPct = computeDiscountPct(
    sp,
    rp !== null && Number.isFinite(rp) ? rp : null,
  );
  const profitTone =
    profit > 0
      ? "text-emerald-600 dark:text-emerald-400"
      : profit < 0
        ? "text-destructive"
        : "text-muted-foreground";

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span className={`font-mono font-medium ${profitTone}`}>
        {profit < 0 ? "Loss" : "Profit"}: {profit >= 0 ? "+" : "-"}
        {formatMoney(Math.abs(profit), currency)}
      </span>
      {sp > 0 && (
        <span className="font-mono">
          Margin:{" "}
          <span className={`font-medium ${profitTone}`}>
            {marginPct.toFixed(1)}%
          </span>
        </span>
      )}
      {markupPct !== null && (
        <span className="font-mono">Markup: {markupPct.toFixed(1)}%</span>
      )}
      {discountPct !== null && (
        <span className="font-mono text-sky-600 dark:text-sky-400">
          {discountPct.toFixed(1)}% off regular
        </span>
      )}
    </div>
  );
}

export function ProductDrawer({
  open,
  mode,
  orgId,
  userId,
  currency,
  product,
  variants,
  categories,
  brands,
  units,
  attributes = [],
  readOnly = false,
  onOpenChange,
  onSaved,
  onAttributeCreated,
  onMetaCreated,
}: {
  open: boolean;
  mode?: "create" | "edit" | "duplicate";
  orgId: number;
  userId: number;
  currency: string;
  product: ProductRow | null;
  variants: readonly ProductVariantRow[];
  categories: readonly ProductCategoryRow[];
  brands: readonly ProductBrandRow[];
  units: readonly ProductUnitRow[];
  attributes?: readonly ProductAttributeRow[];
  readOnly?: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (
    saved: ProductRow,
    savedVariants: ProductVariantRow[],
    isNew: boolean,
  ) => void;
  onAttributeCreated?: (saved: ProductAttributeRow) => void;
  onMetaCreated?: () => void;
}) {
  const isDuplicate = Boolean(product) && mode === "duplicate";
  const isEditing = Boolean(product) && !isDuplicate;
  const canQuickAdd = !readOnly && productsPermission.has("create");
  const canViewCost = productsPermission.has("view_cost");
  const workspace = useUserBranchWorkspace();
  const orgBranches = workspace?.branches ?? [];
  const hasInventoryApp = Boolean(
    workspace?.org.installedApps.includes("inventory"),
  );
  const canAdjustInventory =
    hasInventoryApp && inventoryPermission.has("adjust");
  const variantBarcodeRefs = useRef<Record<string, HTMLInputElement | null>>(
    {},
  );
  const [view, setView] = useState<"details" | "variants">("details");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [productType, setProductType] = useState<
    "physical" | "digital" | "service"
  >("physical");
  const [status, setStatus] = useState<"active" | "draft" | "archived">(
    "active",
  );
  const [categoryId, setCategoryId] = useState<string>("none");
  const [brandId, setBrandId] = useState<string>("none");
  const [supplierId, setSupplierId] = useState<string>("none");
  const [supplierLinkId, setSupplierLinkId] = useState<number | null>(null);
  const [unitId, setUnitId] = useState<string>("none");
  const [activeTab, setActiveTab] = useState<
    "general" | "variants" | "settings"
  >("general");
  const hasSuppliersApp = Boolean(
    workspace?.org.installedApps.includes("suppliers"),
  );
  const hasWarrantyApp = Boolean(
    workspace?.org.installedApps.includes("warranty"),
  );
  const [warrantyRecordId, setWarrantyRecordId] = useState<number | null>(null);
  const { data: suppliersData } = useSync(async () => {
    if (!hasSuppliersApp || !orgId) {
      return [] as { id: number; name: string; logo: string | null }[];
    }
    const rows = (await SupplierModel.find({
      where: { organization: orgId },
      select: { id: true, name: true, logo: true },
      order: { name: "asc" },
      limit: { take: 200 },
    }).catch(() => [])) as any[];
    return rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name ?? ""),
      logo: typeof r.logo === "string" && r.logo ? r.logo : null,
    }));
  }, [hasSuppliersApp, orgId]);
  const supplierOptions = suppliersData ?? [];
  const { data: productSettingsData } = useSync(
    () =>
      open && orgId
        ? getProductSettings(orgId)
        : Promise.resolve(DEFAULT_PRODUCT_SETTINGS),
    [open, orgId],
  );
  const productSettings = productSettingsData ?? DEFAULT_PRODUCT_SETTINGS;
  const skuPrefix = productSettings.skuPrefix || undefined;
  const [taxRate, setTaxRate] = useState("0");
  const [hasWarranty, setHasWarranty] = useState(false);
  const [warrantyValue, setWarrantyValue] = useState("12");
  const [warrantyUnit, setWarrantyUnit] = useState<"days" | "months" | "years">(
    "months",
  );
  const [warrantyType, setWarrantyType] = useState<
    "none" | "brand" | "replacement" | "service"
  >("brand");
  const [tagsText, setTagsText] = useState("");
  const [trackInventory, setTrackInventory] = useState(true);
  const [addOpeningStock, setAddOpeningStock] = useState(false);
  const [stockBranchId, setStockBranchId] = useState<string>("");
  const [, setShowMore] = useState(false);

  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [removeThumb, setRemoveThumb] = useState(false);

  const [hasVariants, setHasVariants] = useState(false);
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>([]);
  const [optionInputs, setOptionInputs] = useState<Record<number, string>>({});
  const [editingOptionIdx, setEditingOptionIdx] = useState<number | null>(null);
  const [singleVariant, setSingleVariant] = useState<DraftVariant>(() =>
    makeEmptyVariant({ isDefault: true }),
  );
  const [multiVariants, setMultiVariants] = useState<DraftVariant[]>([]);
  const [openVariantKey, setOpenVariantKey] = useState<string | null>(null);
  const [showBulkFill, setShowBulkFill] = useState(false);
  const [bulkSelling, setBulkSelling] = useState("");
  const [bulkCost, setBulkCost] = useState("");
  const [bulkRegular, setBulkRegular] = useState("");
  const [bulkWeight, setBulkWeight] = useState("");
  const [bulkOpeningQty, setBulkOpeningQty] = useState("");

  const [saving, setSaving] = useState(false);
  const [savingAttrIdx, setSavingAttrIdx] = useState<number | null>(null);
  const [, setQuickAddTarget] = useState<
    "category" | "brand" | "unit" | null
  >(null);
  const [addedCategories, setAddedCategories] = useState<ProductCategoryRow[]>(
    [],
  );
  const [addedBrands, setAddedBrands] = useState<ProductBrandRow[]>([]);
  const [addedUnits, setAddedUnits] = useState<ProductUnitRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const mergedCategories = useMemo(() => {
    const ids = new Set(categories.map((c) => c.id));
    return [...categories, ...addedCategories.filter((c) => !ids.has(c.id))];
  }, [categories, addedCategories]);

  const mergedBrands = useMemo(() => {
    const ids = new Set(brands.map((b) => b.id));
    return [...brands, ...addedBrands.filter((b) => !ids.has(b.id))];
  }, [brands, addedBrands]);

  const mergedUnits = useMemo(() => {
    const ids = new Set(units.map((u) => u.id));
    return [...units, ...addedUnits.filter((u) => !ids.has(u.id))];
  }, [units, addedUnits]);

  const activeAttributes = attributes.filter((a) => a.status === "active");
  const unusedAttributes = activeAttributes.filter(
    (attr) =>
      !optionGroups.some(
        (g) => g.name.trim().toLowerCase() === attr.name.trim().toLowerCase(),
      ),
  );

  useEffect(() => {
    if (!open) return;
    setView("details");
    setError(null);
    setQuickAddTarget(null);
    setThumbFile(null);
    setRemoveThumb(false);
    setOptionInputs({});
    setEditingOptionIdx(null);
    setShowMore(false);
    setShowBulkFill(false);
    setBulkSelling("");
    setBulkCost("");
    setBulkRegular("");
    setBulkWeight("");
    setBulkOpeningQty("");
    setAddOpeningStock(false);
    setStockBranchId(
      workspace?.branch.id
        ? String(workspace.branch.id)
        : orgBranches[0]?.id
          ? String(orgBranches[0].id)
          : "",
    );

    if (product) {
      if (isDuplicate) {
        setName(`${product.name} (Copy)`);
        setSlug(slugify(`${product.name} copy`));
        setSlugEdited(false);
      } else {
        setName(product.name);
        setSlug(product.slug);
        setSlugEdited(true);
      }
      setShortDescription(product.shortDescription ?? "");
      setDescription(product.description ?? "");
      setProductType(product.productType);
      setStatus(product.status);
      setCategoryId(product.categoryId ? String(product.categoryId) : "none");
      setBrandId(product.brandId ? String(product.brandId) : "none");
      setSupplierId("none");
      setSupplierLinkId(null);
      if (hasSuppliersApp && orgId && product.id) {
        void SupplierLinkModel.findOne({
          where: {
            organization: orgId,
            entityType: "product",
            entityId: product.id,
          },
        })
          .then((lk: any) => {
            if (!lk) return;
            setSupplierLinkId(Number(lk.id));
            const sid = extractRelationId(lk.supplier);
            if (sid > 0) setSupplierId(String(sid));
          })
          .catch(() => {});
      }
      setUnitId(product.unitId ? String(product.unitId) : "none");
      setTaxRate(String(product.taxRate ?? 0));
      setHasWarranty(false);
      setWarrantyValue("12");
      setWarrantyUnit("months");
      setWarrantyType("brand");
      setWarrantyRecordId(null);
      if (hasWarrantyApp && orgId && product.id) {
        void WarrantyModel.findOne({
          where: {
            organization: orgId,
            entityType: "product",
            entityId: product.id,
          },
        })
          .then((w: any) => {
            if (!w) return;
            setWarrantyRecordId(Number(w.id));
            setHasWarranty(true);
            setWarrantyValue(String(w.durationValue ?? 12));
            setWarrantyUnit(
              (w.durationUnit as WarrantyUnit) === "days" ||
                (w.durationUnit as WarrantyUnit) === "years"
                ? (w.durationUnit as WarrantyUnit)
                : "months",
            );
            setWarrantyType(
              w.warrantyType === "replacement" || w.warrantyType === "service"
                ? w.warrantyType
                : "brand",
            );
          })
          .catch(() => {});
      }
      setTagsText(product.tags.join(", "));
      setTrackInventory(product.trackInventory);
      setHasVariants(product.hasVariants);
      setOptionGroups(product.options ?? []);

      const mapped = variants.map((v, idx) => {
        const draft = fromVariantRow(v);
        if (!isDuplicate) return draft;
        return {
          ...draft,
          localKey: `dup-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          id: undefined,
          sku: "",
          barcode: "",
          image: null,
          imageFile: null,
          removeImage: false,
        };
      });
      if (product.hasVariants) {
        setMultiVariants(mapped);
        setOpenVariantKey(mapped[0]?.localKey ?? null);
        setSingleVariant(
          mapped[0]
            ? { ...mapped[0], title: "Default", isDefault: true }
            : makeEmptyVariant({ isDefault: true }),
        );
      } else {
        const def = mapped.find((v) => v.isDefault) ?? mapped[0];
        setSingleVariant(
          def ? { ...def, isDefault: true } : makeEmptyVariant({ isDefault: true }),
        );
        setMultiVariants([]);
        setOpenVariantKey(null);
      }
    } else {
      setName("");
      setSlug("");
      setSlugEdited(false);
      setShortDescription("");
      setDescription("");
      setProductType(productSettings.defaultProductType);
      setStatus(productSettings.defaultStatus);
      setCategoryId("none");
      setBrandId("none");
      setUnitId(
        productSettings.defaultUnitId
          ? String(productSettings.defaultUnitId)
          : "none",
      );
      setTaxRate(String(productSettings.defaultTaxRate ?? 0));
      setTagsText("");
      setTrackInventory(productSettings.defaultTrackInventory);
      setHasVariants(false);
      setOptionGroups([]);
      setSingleVariant(makeEmptyVariant({ isDefault: true }));
      setMultiVariants([]);
      setOpenVariantKey(null);
    }
  }, [open, product, variants, isDuplicate]);

  useEffect(() => {
    if (!open || product || isDuplicate || !productSettingsData) return;
    setProductType(productSettingsData.defaultProductType);
    setStatus(productSettingsData.defaultStatus);
    if (productSettingsData.defaultUnitId) {
      setUnitId((prev) =>
        prev === "none" ? String(productSettingsData.defaultUnitId) : prev,
      );
    }
    setTrackInventory(productSettingsData.defaultTrackInventory);
    if (productSettingsData.defaultTaxRate > 0) {
      setTaxRate((prev) =>
        prev === "0" || prev === ""
          ? String(productSettingsData.defaultTaxRate)
          : prev,
      );
    }
  }, [open, product, isDuplicate, productSettingsData]);

  const syncCombinations = (groups: ProductOptionGroup[]) => {
    const combos = buildVariantCombinations(groups);
    if (combos.length === 0) {
      setMultiVariants((prev) => prev.filter((v) => v.optionValues.length === 0));
      return;
    }

    let firstLocalKey: string | null = null;
    setMultiVariants((prev) => {
      const byTitle = new Map(prev.map((v) => [v.title.toLowerCase(), v]));
      const template =
        prev.find(
          (v) =>
            parseNonNegNumber(v.sellingPrice, 0) > 0 ||
            parseNonNegNumber(v.costPrice, 0) > 0,
        ) ??
        prev[0] ??
        singleVariant;

      const nextList = combos.map((combo, idx) => {
        const existing = byTitle.get(combo.title.toLowerCase());
        if (existing) {
          return {
            ...existing,
            optionValues: combo.optionValues,
            isDefault: idx === 0,
          };
        }
        return makeEmptyVariant({
          title: combo.title,
          optionValues: combo.optionValues,
          sellingPrice: template.sellingPrice || "0",
          costPrice: template.costPrice || "0",
          regularPrice: template.regularPrice || "",
          weight: template.weight || "",
          sku: generateSku(name.trim() || "PRD", combo.title, skuPrefix),
          isDefault: idx === 0,
        });
      });

      firstLocalKey = nextList[0]?.localKey ?? null;
      if (
        nextList.length > 1 &&
        nextList.every((v) => parseNonNegNumber(v.sellingPrice, 0) === 0)
      ) {
        setShowBulkFill(true);
      }
      return nextList;
    });
    if (firstLocalKey) {
      const fallbackKey = firstLocalKey;
      setOpenVariantKey((cur) => cur ?? fallbackKey);
    }
  };

  const openVariantsView = () => {
    if (!hasVariants) {
      setHasVariants(true);
    } else {
      if (
        optionGroups.length > 0 &&
        optionGroups.every((g) => g.values.length === 0)
      ) {
        setEditingOptionIdx(0);
      }
      if (
        multiVariants.length > 0 &&
        !multiVariants.some((v) => v.localKey === openVariantKey)
      ) {
        setOpenVariantKey(multiVariants[0]?.localKey ?? null);
      }
    }
    setView("variants");
  };

  const handleDisableVariants = () => {
    const first = multiVariants[0];
    if (first) {
      setSingleVariant((prev) => ({
        ...prev,
        id: prev.id ?? first.id,
        title: "Default",
        optionValues: [],
        costPrice: first.costPrice,
        sellingPrice: first.sellingPrice,
        regularPrice: first.regularPrice,
        weight: first.weight,
        sku: first.sku,
        barcode: first.barcode,
        image: first.image,
        imageFile: first.imageFile,
        removeImage: first.removeImage,
        isDefault: true,
      }));
    }
    setHasVariants(false);
    setOptionGroups([]);
    setMultiVariants([]);
    setOpenVariantKey(null);
    setEditingOptionIdx(null);
    setView("details");
  };

  const handleBackToDetails = () => {
    const hasConfiguredOptions = optionGroups.some((g) => g.values.length > 0);
    if (!readOnly && !hasConfiguredOptions && multiVariants.length === 0) {
      handleDisableVariants();
      return;
    }
    setView("details");
  };

  const addOptionGroup = () => {
    const nextIdx = optionGroups.length;
    setOptionGroups((prev) => [...prev, { name: "", values: [] }]);
    setEditingOptionIdx(nextIdx);
  };

  const addOptionFromAttribute = (attr: ProductAttributeRow) => {
    const existingIdx = optionGroups.findIndex(
      (g) => g.name.trim().toLowerCase() === attr.name.trim().toLowerCase(),
    );
    if (existingIdx >= 0) {
      setEditingOptionIdx(existingIdx);
      return;
    }
    const nextIdx = optionGroups.length;
    setOptionGroups((prev) => [...prev, { name: attr.name, values: [] }]);
    setEditingOptionIdx(nextIdx);
  };

  const applyPresetValues = (idx: number, presetVals: readonly string[]) => {
    if (presetVals.length === 0) return;
    const next = optionGroups.map((grp, i) => {
      if (i !== idx) return grp;
      const existingLower = new Set(grp.values.map((v) => v.toLowerCase()));
      const additions = presetVals.filter(
        (p) => !existingLower.has(p.toLowerCase()),
      );
      return { ...grp, values: [...grp.values, ...additions] };
    });
    setOptionGroups(next);
    syncCombinations(next);
  };

  const handleSaveGroupAsAttribute = async (idx: number) => {
    const grp = optionGroups[idx];
    if (!grp) return;
    const cleanName = grp.name.trim();
    const cleanSlug = slugify(cleanName);
    if (!cleanName || !cleanSlug) {
      setError("Enter an option name before saving as an attribute.");
      return;
    }
    setSavingAttrIdx(idx);
    try {
      const created = await ProductAttributeModel.create({
        data: {
          organization: orgId,
          name: cleanName,
          slug: cleanSlug,
          values: grp.values,
          status: "active",
        },
      });
      const createdId = Number(unwrapMutationRow(created)?.id ?? 0);
      const fresh = createdId
        ? await ProductAttributeModel.findById(createdId)
        : null;
      const saved = mapAttributeRow(
        fresh ?? {
          id: createdId,
          name: cleanName,
          slug: cleanSlug,
          values: grp.values,
          status: "active",
        },
      );
      onAttributeCreated?.(saved);
      toast.add({
        title: `Saved "${saved.name}" to Attributes.`,
        type: "success",
      });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : "Failed to save attribute.",
        type: "error",
      });
    } finally {
      setSavingAttrIdx(null);
    }
  };

  const removeOptionGroup = (idx: number) => {
    const next = optionGroups.filter((_, i) => i !== idx);
    setOptionGroups(next);
    setEditingOptionIdx((cur) => {
      if (cur === null) return null;
      if (cur === idx) return null;
      return cur > idx ? cur - 1 : cur;
    });
    syncCombinations(next);
  };

  const addOptionValue = (idx: number, rawVal: string) => {
    const parts = rawVal
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const next = optionGroups.map((grp, i) => {
      if (i !== idx) return grp;
      const existingLower = new Set(grp.values.map((v) => v.toLowerCase()));
      const additions = parts.filter((p) => !existingLower.has(p.toLowerCase()));
      return { ...grp, values: [...grp.values, ...additions] };
    });
    setOptionGroups(next);
    setOptionInputs((prev) => ({ ...prev, [idx]: "" }));
    syncCombinations(next);
  };

  const removeOptionValue = (groupIdx: number, valIdx: number) => {
    const next = optionGroups.map((grp, i) =>
      i === groupIdx
        ? { ...grp, values: grp.values.filter((_, vi) => vi !== valIdx) }
        : grp,
    );
    setOptionGroups(next);
    syncCombinations(next);
  };

  const updateMultiVariant = (
    localKey: string,
    patch: Partial<DraftVariant>,
  ) => {
    setMultiVariants((prev) =>
      prev.map((v) => (v.localKey === localKey ? { ...v, ...patch } : v)),
    );
  };

  const selectIfZero = (e: React.FocusEvent<HTMLInputElement>) => {
    if (e.target.value === "0") e.target.select();
  };

  const handleApplyBulk = () => {
    const hasSelling = bulkSelling.trim() !== "";
    const hasCost = bulkCost.trim() !== "";
    const hasRegular = bulkRegular.trim() !== "";
    const hasWeight = productType === "physical" && bulkWeight.trim() !== "";
    const hasOpeningQty =
      showInitialStock && addOpeningStock && bulkOpeningQty.trim() !== "";
    if (!hasSelling && !hasCost && !hasRegular && !hasWeight && !hasOpeningQty) {
      return;
    }

    setMultiVariants((prev) =>
      prev.map((v) => ({
        ...v,
        ...(hasSelling ? { sellingPrice: bulkSelling.trim() } : {}),
        ...(hasCost ? { costPrice: bulkCost.trim() } : {}),
        ...(hasRegular ? { regularPrice: bulkRegular.trim() } : {}),
        ...(hasWeight ? { weight: bulkWeight.trim() } : {}),
        ...(hasOpeningQty ? { openingQty: bulkOpeningQty.trim() } : {}),
      })),
    );
    setBulkSelling("");
    setBulkCost("");
    setBulkRegular("");
    setBulkWeight("");
    setBulkOpeningQty("");
    setShowBulkFill(false);
    toast.add({
      title: `Applied values to ${multiVariants.length} variants.`,
      type: "success",
    });
  };

  const handleFillMissingCodes = (kind: "sku" | "barcode") => {
    let updatedCount = 0;
    const nextList = multiVariants.map((v) => {
      if (kind === "sku" && !v.sku.trim()) {
        updatedCount++;
        return {
          ...v,
          sku: generateSku(name.trim() || "PRD", v.title, skuPrefix),
        };
      }
      if (kind === "barcode" && !v.barcode.trim()) {
        updatedCount++;
        return { ...v, barcode: generateBarcode() };
      }
      return v;
    });
    if (updatedCount > 0) {
      setMultiVariants(nextList);
    }
    toast.add({
      title:
        updatedCount > 0
          ? `Generated ${kind === "sku" ? "SKUs" : "barcodes"} for ${updatedCount} variants.`
          : `All variants already have ${kind === "sku" ? "SKUs" : "barcodes"}.`,
      type: updatedCount > 0 ? "success" : "info",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;

    const cleanName = name.trim();
    const cleanSlug = slugify(slug.trim() || cleanName);
    if (!cleanName) {
      setError("Product name is required.");
      setView("details");
      return;
    }
    if (!cleanSlug) {
      setError("A valid product slug is required.");
      setView("details");
      return;
    }

    const activeVariants = hasVariants ? multiVariants : [singleVariant];
    if (activeVariants.length === 0) {
      setError("Add at least one product variant before saving.");
      setView("variants");
      return;
    }

    for (const v of activeVariants) {
      if (hasVariants && !v.title.trim()) {
        setError("Every variant must have a title.");
        setOpenVariantKey(v.localKey);
        setView("variants");
        return;
      }
      const sp = Number(v.sellingPrice);
      const cp = Number(v.costPrice || "0");
      if (!Number.isFinite(sp) || sp < 0 || !Number.isFinite(cp) || cp < 0) {
        setError("Selling and cost prices must be valid non-negative numbers.");
        if (hasVariants) {
          setOpenVariantKey(v.localKey);
          setView("variants");
        }
        return;
      }
      if (showInitialStock && addOpeningStock && v.openingQty.trim() !== "") {
        const qty = Number(v.openingQty);
        if (!Number.isFinite(qty) || qty < 0) {
          setError("Opening stock quantity must be a valid non-negative number.");
          if (hasVariants) {
            setOpenVariantKey(v.localKey);
            setView("variants");
          }
          return;
        }
        if (!allowDecimalUnit && !Number.isInteger(qty)) {
          setError(
            `${unitShort} requires a whole number for opening stock quantity.`,
          );
          if (hasVariants) {
            setOpenVariantKey(v.localKey);
            setView("variants");
          }
          return;
        }
      }
    }

    if (productSettings.uniqueSkuValidation) {
      const seenSkus = new Set<string>();
      for (const v of activeVariants) {
        const cleanSku = v.sku.trim();
        if (!cleanSku) continue;
        const key = cleanSku.toLowerCase();
        if (seenSkus.has(key)) {
          setError(`Duplicate SKU "${cleanSku}" found in this product.`);
          if (hasVariants) {
            setOpenVariantKey(v.localKey);
            setView("variants");
          }
          return;
        }
        seenSkus.add(key);
      }

      if (seenSkus.size > 0) {
        try {
          const existingVars = (await ProductVariantModel.find({
            where: {
              organization: orgId,
              sku: { in: activeVariants.map((v) => v.sku.trim()).filter(Boolean) },
            },
            select: { id: true, sku: true, product: true },
          }).catch(() => [])) as any[];
          const currentProductId = isEditing && product ? Number(product.id) : 0;
          const conflict = (existingVars ?? []).find((ev) => {
            const evSku = String(ev.sku ?? "").trim().toLowerCase();
            if (!evSku || !seenSkus.has(evSku)) return false;
            const evProdId = extractRelationId(ev.product);
            if (currentProductId && evProdId === currentProductId) return false;
            return true;
          });
          if (conflict) {
            setError(
              `SKU "${String(conflict.sku)}" is already used by another product.`,
            );
            return;
          }
        } catch {
          // Non-blocking if lookup fails
        }
      }
    }

    const parsedTags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const normalizedGroups = hasVariants
      ? optionGroups
          .map((g) => ({
            name: g.name.trim(),
            values: g.values.map((v) => v.trim()).filter(Boolean),
          }))
          .filter((g) => g.name.length > 0 && g.values.length > 0)
      : [];

    setSaving(true);
    setError(null);

    try {
      const cleanShort = shortDescription.trim();
      const plainDesc = stripHtml(description);
      const cleanDesc = description.trim();
      const productPayload = {
        organization: orgId,
        category: categoryId === "none" ? null : Number(categoryId),
        brand: brandId === "none" ? null : Number(brandId),
        unit: unitId === "none" ? null : Number(unitId),
        name: cleanName,
        slug: cleanSlug,
        shortDescription: cleanShort
          ? cleanShort.slice(0, 200)
          : plainDesc
            ? plainDesc.slice(0, 160)
            : null,
        description: plainDesc ? cleanDesc : null,
        productType,
        hasVariants,
        trackInventory: productType === "service" ? false : trackInventory,
        taxRate: parseNonNegNumber(taxRate, 0),
        tags: parsedTags,
        options: normalizedGroups,
        status,
        ...(!isEditing ? { createdBy: userId } : {}),
        ...(thumbFile
          ? { thumbnail: thumbFile }
          : removeThumb
            ? { thumbnail: null }
            : {}),
      };

      let savedProductId: number;
      if (isEditing && product) {
        await ProductModel.update({
          where: { id: product.id },
          data: productPayload,
        });
        savedProductId = product.id;
      } else {
        const created = await ProductModel.create({
          data: productPayload,
        });
        savedProductId = Number(unwrapMutationRow(created)?.id ?? 0);
      }

      if (hasSuppliersApp && savedProductId > 0) {
        if (supplierId !== "none") {
          const linkData = {
            organization: orgId,
            supplier: Number(supplierId),
            sourceApp: "products",
            entityType: "product",
            entityId: savedProductId,
          };
          if (supplierLinkId) {
            await SupplierLinkModel.update({
              where: { id: supplierLinkId },
              data: linkData,
            });
          } else {
            await SupplierLinkModel.create({ data: linkData });
          }
        } else if (supplierLinkId) {
          await SupplierLinkModel.delete({ where: { id: supplierLinkId } });
        }
      }

      if (hasWarrantyApp && savedProductId > 0) {
        if (hasWarranty && productType !== "service") {
          const wData = {
            organization: orgId,
            sourceApp: "products",
            entityType: "product",
            entityId: savedProductId,
            durationValue: Math.max(1, Math.round(Number(warrantyValue) || 1)),
            durationUnit: warrantyUnit,
            warrantyType: (
              warrantyType === "none" ? "brand" : warrantyType
            ) as WarrantyType,
          };
          if (warrantyRecordId) {
            await WarrantyModel.update({
              where: { id: warrantyRecordId },
              data: wData,
            });
          } else {
            await WarrantyModel.create({ data: wData });
          }
        } else if (warrantyRecordId) {
          await WarrantyModel.delete({ where: { id: warrantyRecordId } });
        }
      }

      const freshProduct = savedProductId
        ? await ProductModel.findById(savedProductId)
        : null;
      const savedProduct = mapProductRow(
        freshProduct ?? { id: savedProductId, ...productPayload },
      );

      const keepIds = new Set(
        activeVariants.map((v) => v.id).filter((id): id is number => Boolean(id)),
      );
      if (isEditing && product) {
        for (const oldVariant of variants) {
          if (!keepIds.has(oldVariant.id)) {
            await ProductVariantModel.delete({ where: { id: oldVariant.id } });
          }
        }
      }

      const savedVariants: ProductVariantRow[] = [];
      for (let i = 0; i < activeVariants.length; i++) {
        const dv = activeVariants[i]!;
        const variantPayload = {
          organization: orgId,
          product: savedProduct.id,
          title: hasVariants ? dv.title.trim() : "Default",
          optionValues: hasVariants ? dv.optionValues : [],
          sku:
            dv.sku.trim() ||
            (productSettings.autoGenerateSku && !isEditing
              ? generateSku(name.trim() || "PRD", hasVariants ? dv.title : undefined, skuPrefix)
              : null),
          barcode: dv.barcode.trim() || null,
          costPrice: parseNonNegNumber(dv.costPrice, 0),
          sellingPrice: parseNonNegNumber(dv.sellingPrice, 0),
          regularPrice: parseOptionalNonNegNumber(dv.regularPrice),
          weight:
            productType === "physical"
              ? parseOptionalNonNegNumber(dv.weight)
              : null,
          ...(dv.imageFile
            ? { image: dv.imageFile }
            : dv.removeImage
              ? { image: null }
              : {}),
          isDefault: i === 0,
          sortOrder: i,
          status: dv.status,
        };

        let savedVarId: number;
        if (dv.id) {
          await ProductVariantModel.update({
            where: { id: dv.id },
            data: variantPayload,
          });
          savedVarId = dv.id;
        } else {
          const createdVar = await ProductVariantModel.create({
            data: variantPayload,
          });
          savedVarId = Number(unwrapMutationRow(createdVar)?.id ?? 0);
        }

        const freshVar = savedVarId
          ? await ProductVariantModel.findById(savedVarId)
          : null;
        savedVariants.push(
          mapVariantRow(freshVar ?? { id: savedVarId, ...variantPayload }),
        );
      }

      let openingUnitsTotal = 0;
      const targetBranchId = Number(stockBranchId) || workspace?.branch.id || 0;
      if (showInitialStock && addOpeningStock && targetBranchId > 0) {
        for (let i = 0; i < activeVariants.length; i++) {
          const dv = activeVariants[i]!;
          const sv = savedVariants[i];
          const openingQty = parseNonNegNumber(dv.openingQty, 0);
          if (!sv || openingQty <= 0) continue;

          const qtyRounded = Number(openingQty.toFixed(3));
          const reorderVal = parseNonNegNumber(dv.reorderPoint || "5", 5);
          const binVal = dv.binLocation.trim() || null;

          await InventoryStockModel.create({
            data: {
              organization: orgId,
              branch: targetBranchId,
              product: savedProduct.id,
              variant: sv.id,
              quantity: qtyRounded,
              reserved: 0,
              reorderPoint: reorderVal,
              binLocation: binVal,
            },
          });

          await InventoryMovementModel.create({
            data: {
              organization: orgId,
              branch: targetBranchId,
              product: savedProduct.id,
              variant: sv.id,
              type: "opening",
              quantityChange: qtyRounded,
              quantityBefore: 0,
              quantityAfter: qtyRounded,
              unitCost: sv.costPrice,
              reason: "Opening stock on product creation",
              referenceType: "manual",
              referenceId: null,
              createdBy: userId || null,
            },
          });

          openingUnitsTotal = Number((openingUnitsTotal + qtyRounded).toFixed(3));
        }
      }

      toast.add({
        title: isEditing
          ? `${savedProduct.name} updated.`
          : openingUnitsTotal > 0
            ? `${savedProduct.name} created with ${openingUnitsTotal} ${unitShort} opening stock.`
            : `${savedProduct.name} created.`,
        type: "success",
      });
      onSaved(savedProduct, savedVariants, !isEditing);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product.");
    } finally {
      setSaving(false);
    }
  };

  const showInitialStock =
    !isEditing &&
    canAdjustInventory &&
    productType !== "service" &&
    trackInventory;

  const selectedUnit = units.find((u) => String(u.id) === unitId) ?? null;
  const unitShort = selectedUnit?.shortName ?? "pcs";
  const allowDecimalUnit = selectedUnit?.allowDecimal ?? false;

  const variantSummary = (() => {
    if (!hasVariants || multiVariants.length === 0) return null;
    const nums = multiVariants.map((v) => parseNonNegNumber(v.sellingPrice, 0));
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const priceLabel =
      min === max
        ? formatMoney(min, currency)
        : `${formatMoney(min, currency)} – ${formatMoney(max, currency)}`;
    const titles = multiVariants
      .slice(0, 3)
      .map((v) => v.title)
      .join(", ");
    return {
      priceLabel,
      preview:
        multiVariants.length > 3
          ? `${titles} +${multiVariants.length - 3} more`
          : titles,
    };
  })();

  return (
    <>
        <form onSubmit={handleSubmit} className="flex h-full min-h-0 flex-1 flex-col">
          <div className="border-b px-4 pt-2 sm:px-6">
            <Tabs
              value={view === "variants" ? "variants" : activeTab}
              onValueChange={(v) => {
                const next = v as "general" | "variants" | "settings";
                if (next === "variants") {
                  setActiveTab("variants");
                  openVariantsView();
                } else {
                  setActiveTab(next);
                  if (view === "variants") handleBackToDetails();
                }
              }}
            >
              <TabsList variant="line">
                <TabsTrigger value="general">General</TabsTrigger>
                {hasVariants && (
                  <TabsTrigger value="variants">
                    Variants
                    {multiVariants.length > 0 && (
                      <span className="ml-1 font-mono text-[10px] text-muted-foreground">
                        ({multiVariants.length})
                      </span>
                    )}
                  </TabsTrigger>
                )}
                <TabsTrigger value="settings">Settings</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <fieldset
              disabled={readOnly || saving}
              className="flex min-w-0 flex-col gap-5 p-4 sm:gap-6 sm:p-6"
            >
              {error && (
                <Alert variant="destructive">
                  <AlertCircleIcon />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {view === "details" ? (
                <>
                  {/* Basic Details (General Tab) */}
                  <div
                    className={
                      activeTab === "general" ? "flex flex-col gap-6" : "hidden"
                    }
                  >
                    <div className="flex flex-col gap-3">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Media
                      </span>
                      <ImageUploadField
                        label="Thumbnail"
                        valueUrl={isEditing ? (product?.thumbnail ?? null) : null}
                        file={thumbFile}
                        removed={removeThumb}
                        maxBytes={4 * 1024 * 1024}
                        hint="JPG, PNG, or WEBP up to 4MB."
                        onChangeFile={(file) => {
                          setThumbFile(file);
                          setRemoveThumb(false);
                        }}
                        onRemove={() => {
                          setThumbFile(null);
                          setRemoveThumb(true);
                        }}
                        onError={setError}
                      />
                    </div>

                    <div className="flex flex-col gap-3 border-t pt-5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Basic Information
                      </span>
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="prod-name">Product Name</Label>
                        <Input
                          id="prod-name"
                          value={name}
                          onChange={(e) => {
                            const next = e.target.value;
                            setName(next);
                            if (!slugEdited) setSlug(slugify(next));
                          }}
                          placeholder="e.g. Heavyweight Cotton T-Shirt"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 border-t pt-5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Organization
                      </span>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <Label>Status</Label>
                          <Select
                            value={status}
                            onValueChange={(v) =>
                              setStatus(
                                v === "draft" || v === "archived" ? v : "active",
                              )
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue>
                                {status === "draft"
                                  ? "Draft"
                                  : status === "archived"
                                    ? "Archived"
                                    : "Active"}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="draft">Draft</SelectItem>
                              <SelectItem value="archived">Archived</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <Label>Category</Label>
                          {canQuickAdd && (
                            <button
                              type="button"
                              onClick={() => {
                                Drawer.open(
                                  "products:category",
                                  { categories: mergedCategories },
                                  {
                                    title: "New Category",
                                    onSuccess: (saved?: ProductCategoryRow) => {
                                      if (!saved) return;
                                      setAddedCategories((prev) =>
                                        prev.some((c) => c.id === saved.id)
                                          ? prev
                                          : [...prev, saved],
                                      );
                                      setCategoryId(String(saved.id));
                                      onMetaCreated?.();
                                    },
                                  },
                                );
                              }}
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                            >
                              <Plus className="size-3" />
                              Add
                            </button>
                          )}
                        </div>
                        <Select
                          value={categoryId}
                          onValueChange={(v) => setCategoryId(v ?? "none")}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {categoryId === "none"
                                ? "Uncategorized"
                                : (mergedCategories.find(
                                    (c) => String(c.id) === categoryId,
                                  )?.name ?? "Uncategorized")}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Uncategorized</SelectItem>
                            {mergedCategories.map((c) => (
                              <SelectItem key={c.id} value={String(c.id)}>
                                {c.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <Label>Brand</Label>
                          {canQuickAdd && (
                            <button
                              type="button"
                              onClick={() => {
                                Drawer.open(
                                  "products:brand",
                                  {},
                                  {
                                    title: "New Brand",
                                    onSuccess: (saved?: ProductBrandRow) => {
                                      if (!saved) return;
                                      setAddedBrands((prev) =>
                                        prev.some((b) => b.id === saved.id)
                                          ? prev
                                          : [...prev, saved],
                                      );
                                      setBrandId(String(saved.id));
                                      onMetaCreated?.();
                                    },
                                  },
                                );
                              }}
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                            >
                              <Plus className="size-3" />
                              Add
                            </button>
                          )}
                        </div>
                        <Select
                          value={brandId}
                          onValueChange={(v) => setBrandId(v ?? "none")}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {brandId === "none"
                                ? "No brand"
                                : (mergedBrands.find(
                                    (b) => String(b.id) === brandId,
                                  )?.name ?? "No brand")}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No brand</SelectItem>
                            {mergedBrands.map((b) => (
                              <SelectItem key={b.id} value={String(b.id)}>
                                {b.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <Label>Unit</Label>
                          {canQuickAdd && (
                            <button
                              type="button"
                              onClick={() => {
                                Drawer.open(
                                  "products:unit",
                                  {},
                                  {
                                    title: "New Unit",
                                    onSuccess: (saved?: ProductUnitRow) => {
                                      if (!saved) return;
                                      setAddedUnits((prev) =>
                                        prev.some((u) => u.id === saved.id)
                                          ? prev
                                          : [...prev, saved],
                                      );
                                      setUnitId(String(saved.id));
                                      onMetaCreated?.();
                                    },
                                  },
                                );
                              }}
                              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                            >
                              <Plus className="size-3" />
                              Add
                            </button>
                          )}
                        </div>
                        <Select
                          value={unitId}
                          onValueChange={(v) => setUnitId(v ?? "none")}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {unitId === "none"
                                ? "Default (pcs)"
                                : (() => {
                                    const found = mergedUnits.find(
                                      (u) => String(u.id) === unitId,
                                    );
                                    return found
                                      ? `${found.name} (${found.shortName})`
                                      : "Default (pcs)";
                                  })()}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Default (pcs)</SelectItem>
                            {mergedUnits.map((u) => (
                              <SelectItem key={u.id} value={String(u.id)}>
                                {u.name} ({u.shortName})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {hasSuppliersApp && (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="prod-supplier">Supplier (optional)</Label>
                        <Select
                          value={supplierId}
                          onValueChange={(v) =>
                            setSupplierId(v ? String(v) : "none")
                          }
                        >
                          <SelectTrigger
                            id="prod-supplier"
                            className="w-full"
                            onClear={
                              supplierId !== "none"
                                ? () => setSupplierId("none")
                                : undefined
                            }
                            clearLabel="Clear supplier"
                          >
                            <SelectValue placeholder="Select supplier">
                              {supplierId === "none"
                                ? "None"
                                : (supplierOptions.find(
                                    (s) => String(s.id) === supplierId,
                                  )?.name ?? "None")}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            {supplierOptions.map((s) => (
                              <SelectItem key={s.id} value={String(s.id)}>
                                <span className="flex items-center gap-2">
                                  {s.logo ? (
                                    <img
                                      src={s.logo}
                                      alt={s.name}
                                      className="size-4 shrink-0 rounded-full border object-cover"
                                    />
                                  ) : (
                                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full border bg-muted text-[9px] font-semibold text-muted-foreground">
                                      {s.name.slice(0, 1).toUpperCase()}
                                    </span>
                                  )}
                                  <span>{s.name}</span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    </div>

                    <div className="flex flex-col gap-4 border-t pt-5">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <Label htmlFor="prod-short-desc">
                            Short Description
                          </Label>
                          <span
                            className={`font-mono text-[11px] ${
                              shortDescription.length >= 200
                                ? "text-destructive"
                                : "text-muted-foreground"
                            }`}
                          >
                            {shortDescription.length}/200
                          </span>
                        </div>
                        <Textarea
                          id="prod-short-desc"
                          rows={2}
                          maxLength={200}
                          value={shortDescription}
                          onChange={(e) =>
                            setShortDescription(e.target.value.slice(0, 200))
                          }
                          placeholder="Brief 1-2 line summary for cards & search..."
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="prod-desc">Description</Label>
                        <RichTextEditor
                          id="prod-desc"
                          value={description}
                          onChange={setDescription}
                          placeholder="Detailed product features, specs, or care instructions..."
                        />
                      </div>
                    </div>
                  </div>

                  {/* Single Product Pricing (General Tab) */}
                  {!hasVariants && (
                    <div
                      className={
                        activeTab === "general"
                          ? "flex flex-col gap-4 border-t pt-5"
                          : "hidden"
                      }
                    >
                      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Pricing
                      </span>

                      <div
                        className={
                          canViewCost
                            ? "grid gap-3 sm:grid-cols-3"
                            : "grid gap-3 sm:grid-cols-2"
                        }
                      >
                        {canViewCost && (
                          <div className="flex flex-col gap-1.5">
                            <Label>Cost Price ({currency})</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={singleVariant.costPrice}
                              onFocus={selectIfZero}
                              onChange={(e) =>
                                setSingleVariant((v) => ({
                                  ...v,
                                  costPrice: e.target.value,
                                }))
                              }
                            />
                          </div>
                        )}

                        <div className="flex flex-col gap-1.5">
                          <Label>Selling Price ({currency})</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={singleVariant.sellingPrice}
                            onFocus={selectIfZero}
                            onChange={(e) =>
                              setSingleVariant((v) => ({
                                ...v,
                                sellingPrice: e.target.value,
                              }))
                            }
                            required
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <Label>Regular Price ({currency})</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Optional"
                            value={singleVariant.regularPrice}
                            onChange={(e) =>
                              setSingleVariant((v) => ({
                                ...v,
                                regularPrice: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </div>

                      {canViewCost && (
                        <VariantMarginLine
                          cost={singleVariant.costPrice}
                          selling={singleVariant.sellingPrice}
                          regular={singleVariant.regularPrice}
                          currency={currency}
                        />
                      )}
                    </div>
                  )}

                  {/* Opening Stock moved into Settings tab right alongside Track Inventory */}

                  {/* Clickable Variants Card (shown on General tab) */}
                  <div
                    className={
                      activeTab !== "general"
                        ? "hidden"
                        : hasVariants
                          ? "flex w-full items-center justify-between gap-2 rounded-xl border bg-card p-4 transition-colors hover:border-foreground/25"
                          : "flex w-full items-center justify-between gap-2 rounded-xl border border-dashed bg-card p-4 transition-colors hover:border-foreground/30"
                    }
                  >
                    <button
                      type="button"
                      disabled={readOnly || saving}
                      onClick={openVariantsView}
                      className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Layers className="size-4" />
                        </div>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">
                              {hasVariants ? "Variants" : "Add Variants"}
                            </span>
                            {hasVariants && (
                              <Badge
                                variant="secondary"
                                className="text-[11px]"
                              >
                                {multiVariants.length}
                              </Badge>
                            )}
                            {variantSummary && (
                              <span className="font-mono text-xs text-muted-foreground">
                                {variantSummary.priceLabel}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {variantSummary
                              ? variantSummary.preview
                              : "Create options like Size, Color, or multiple SKUs"}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground">
                        <span>{hasVariants ? "Manage" : "Configure"}</span>
                        <ArrowRight className="size-3.5" />
                      </div>
                    </button>

                    {hasVariants && !readOnly && (
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        disabled={saving}
                        onClick={handleDisableVariants}
                        title="Remove variants & switch back to single product"
                        aria-label="Remove variants"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>

                  {/* Settings Tab (always expanded, no collapsible clutter) */}
                  <div
                    className={
                      activeTab === "settings" ? "flex flex-col gap-4" : "hidden"
                    }
                  >
                    {(true) && (
                      <div className="flex flex-col gap-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="prod-slug">Slug</Label>
                            <Input
                              id="prod-slug"
                              value={slug}
                              onChange={(e) => {
                                setSlugEdited(true);
                                setSlug(e.target.value);
                              }}
                              placeholder="auto-generated-from-name"
                            />
                          </div>

                          <ProductTypeSelectField
                            value={productType}
                            onChange={setProductType}
                          />
                        </div>

                        {!hasVariants && (
                          <div className="flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                              <Label>SKU</Label>
                              <div className="flex gap-1.5">
                                <Input
                                  value={singleVariant.sku}
                                  onChange={(e) =>
                                    setSingleVariant((v) => ({
                                      ...v,
                                      sku: e.target.value,
                                    }))
                                  }
                                  placeholder="SKU-001"
                                />
                                <Button
                                  type="button"
                                  size="icon-lg"
                                  variant="outline"
                                  title="Generate SKU"
                                  onClick={() =>
                                    setSingleVariant((v) => ({
                                      ...v,
                                      sku: generateSku(
                                        name,
                                        undefined,
                                        skuPrefix,
                                      ),
                                    }))
                                  }
                                >
                                  <Wand2 className="size-4" />
                                </Button>
                              </div>
                            </div>

                            {productType === "physical" && (
                              <div className="grid gap-3 sm:grid-cols-2">
                                {hasInventoryApp && (
                                  <div className="flex flex-col gap-1.5">
                                    <Label>Barcode</Label>
                                    <div className="flex gap-1.5">
                                      <Input
                                        value={singleVariant.barcode}
                                        onChange={(e) =>
                                          setSingleVariant((v) => ({
                                            ...v,
                                            barcode: e.target.value,
                                          }))
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter")
                                            e.preventDefault();
                                        }}
                                        placeholder="Optional"
                                      />
                                      <Button
                                        type="button"
                                        size="icon-lg"
                                        variant="outline"
                                        title="Generate Barcode"
                                        onClick={() =>
                                          setSingleVariant((v) => ({
                                            ...v,
                                            barcode: generateBarcode(),
                                          }))
                                        }
                                      >
                                        <Sparkles className="size-4" />
                                      </Button>
                                      {workspace && (
                                        <Button
                                          type="button"
                                          size="icon-lg"
                                          variant="outline"
                                          title="Print Barcode Label"
                                          onClick={() => {
                                            onOpenChange(false);
                                            const query = product?.id
                                              ? `?product=${product.id}`
                                              : "";
                                            navigate(
                                              `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/inventory/labels${query}`,
                                            );
                                          }}
                                        >
                                          <Printer className="size-4" />
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                )}

                                <div className="flex flex-col gap-1.5">
                                  <Label>Weight (kg)</Label>
                                  <Input
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    placeholder="0.250"
                                    value={singleVariant.weight}
                                    onChange={(e) =>
                                      setSingleVariant((v) => ({
                                        ...v,
                                        weight: e.target.value,
                                      }))
                                    }
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="prod-tax">Tax / VAT (%)</Label>
                            <Input
                              id="prod-tax"
                              type="number"
                              step="0.01"
                              min="0"
                              value={taxRate}
                              onChange={(e) => setTaxRate(e.target.value)}
                            />
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <Label htmlFor="prod-tags">Tags</Label>
                            <Input
                              id="prod-tags"
                              value={tagsText}
                              onChange={(e) => setTagsText(e.target.value)}
                              placeholder="cotton, summer, sale"
                            />
                          </div>
                        </div>

                        {productType !== "service" &&
                          workspace?.org.installedApps.includes("warranty") && (
                            <div className="flex flex-col gap-3.5 border-t pt-4">
                              <div className="flex items-center justify-between gap-4">
                                <div className="flex flex-col gap-0.5">
                                  <Label
                                    htmlFor="prod-warranty-toggle"
                                    className="text-sm font-medium"
                                  >
                                    Warranty
                                  </Label>
                                  <span className="text-xs text-muted-foreground">
                                    Enable default warranty for this product.
                                  </span>
                                </div>
                                <Switch
                                  id="prod-warranty-toggle"
                                  checked={hasWarranty}
                                  onCheckedChange={(checked) => {
                                    setHasWarranty(checked);
                                    if (checked && warrantyType === "none") {
                                      setWarrantyType("brand");
                                    }
                                  }}
                                />
                              </div>

                              {hasWarranty && (
                                <div className="grid gap-3 sm:grid-cols-2">
                                  <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="prod-warranty-value">
                                      Duration
                                    </Label>
                                    <div className="flex items-center gap-2">
                                      <Input
                                        id="prod-warranty-value"
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={warrantyValue}
                                        onChange={(e) =>
                                          setWarrantyValue(e.target.value)
                                        }
                                        placeholder="e.g. 12"
                                        className="min-w-0 flex-1"
                                      />
                                      <Select
                                        value={warrantyUnit}
                                        onValueChange={(v) =>
                                          setWarrantyUnit(
                                            (v as "days" | "months" | "years") ||
                                              "months",
                                          )
                                        }
                                      >
                                        <SelectTrigger className="w-28 shrink-0">
                                          <SelectValue>
                                            {warrantyUnit === "years"
                                              ? "Years"
                                              : warrantyUnit === "days"
                                                ? "Days"
                                                : "Months"}
                                          </SelectValue>
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="days">
                                            Days
                                          </SelectItem>
                                          <SelectItem value="months">
                                            Months
                                          </SelectItem>
                                          <SelectItem value="years">
                                            Years
                                          </SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                  </div>

                                  <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="prod-warranty-type">
                                      Warranty Type
                                    </Label>
                                    <Select
                                      value={warrantyType}
                                      onValueChange={(v) =>
                                        setWarrantyType(
                                          (v as
                                            | "brand"
                                            | "replacement"
                                            | "service") || "brand",
                                        )
                                      }
                                    >
                                      <SelectTrigger
                                        id="prod-warranty-type"
                                        className="w-full"
                                      >
                                        <SelectValue className="capitalize">
                                          {warrantyType === "replacement"
                                            ? "Replacement Warranty"
                                            : warrantyType === "service"
                                              ? "Service Warranty"
                                              : "Brand Warranty"}
                                        </SelectValue>
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="brand">
                                          Brand Warranty
                                        </SelectItem>
                                        <SelectItem value="replacement">
                                          Replacement Warranty
                                        </SelectItem>
                                        <SelectItem value="service">
                                          Service Warranty
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                        {productType !== "service" && (
                          <div className="flex flex-col gap-3.5 border-t pt-4">
                            <div className="flex items-center justify-between gap-4">
                              <div className="flex flex-col gap-0.5">
                                <Label
                                  htmlFor="prod-track"
                                  className="text-sm font-medium"
                                >
                                  Track Inventory
                                </Label>
                                <span className="text-xs text-muted-foreground">
                                  Track branch stock quantities in Inventory.
                                </span>
                              </div>
                              <Switch
                                id="prod-track"
                                checked={trackInventory}
                                onCheckedChange={setTrackInventory}
                              />
                            </div>

                            {!hasVariants && showInitialStock && (
                              <div className="flex flex-col gap-3.5 border-t pt-4">
                                <div className="flex items-center justify-between gap-4">
                                  <div className="flex flex-col gap-0.5">
                                    <Label
                                      htmlFor="prod-opening-stock"
                                      className="text-sm font-medium"
                                    >
                                      Opening Stock
                                    </Label>
                                    <span className="text-xs text-muted-foreground">
                                      Add initial stock quantity when creating
                                      this product.
                                    </span>
                                  </div>
                                  <Switch
                                    id="prod-opening-stock"
                                    checked={addOpeningStock}
                                    onCheckedChange={setAddOpeningStock}
                                  />
                                </div>

                                {addOpeningStock && (
                                  <div
                                    className={
                                      orgBranches.length > 1
                                        ? "grid gap-3 sm:grid-cols-2"
                                        : "grid gap-3 sm:grid-cols-3"
                                    }
                                  >
                                    {orgBranches.length > 1 && (
                                      <StockBranchSelectField
                                        value={stockBranchId}
                                        branches={orgBranches}
                                        onChange={setStockBranchId}
                                      />
                                    )}
                                    <div className="flex flex-col gap-1.5">
                                      <Label>Opening Qty ({unitShort})</Label>
                                      <Input
                                        type="number"
                                        step={allowDecimalUnit ? "0.001" : "1"}
                                        min="0"
                                        placeholder="0"
                                        value={singleVariant.openingQty}
                                        onChange={(e) =>
                                          setSingleVariant((v) => ({
                                            ...v,
                                            openingQty: e.target.value,
                                          }))
                                        }
                                      />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                      <Label>Low-Stock Alert</Label>
                                      <Input
                                        type="number"
                                        step={allowDecimalUnit ? "0.001" : "1"}
                                        min="0"
                                        placeholder="5"
                                        value={singleVariant.reorderPoint}
                                        onChange={(e) =>
                                          setSingleVariant((v) => ({
                                            ...v,
                                            reorderPoint: e.target.value,
                                          }))
                                        }
                                      />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                      <Label>Bin / Shelf</Label>
                                      <Input
                                        placeholder="Optional (e.g. Rack A-2)"
                                        value={singleVariant.binLocation}
                                        onChange={(e) =>
                                          setSingleVariant((v) => ({
                                            ...v,
                                            binLocation: e.target.value,
                                          }))
                                        }
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                /* Variants Sub-View: Flat Cards, Zero Nested Boxes */
                <div className="flex flex-col gap-6">
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setActiveTab("general");
                        handleBackToDetails();
                      }}
                    >
                      <ArrowLeft className="size-3.5" />
                      Back to details
                    </Button>

                    {!readOnly && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1.5 px-2.5 text-xs text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                        onClick={handleDisableVariants}
                      >
                        <Trash2 className="size-3" />
                        Remove variants
                      </Button>
                    )}
                  </div>

                  {/* Option Groups (single clean card with Edit/Done & unified tag input) */}
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Options
                      </span>
                      {!readOnly && (
                        <div className="flex items-center gap-1.5">
                          {unusedAttributes.length > 0 && (
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 gap-1 px-2.5 text-xs"
                                  />
                                }
                              >
                                <Sliders className="size-3" />
                                Pick Attribute
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-52">
                                {unusedAttributes.map((attr) => (
                                  <DropdownMenuItem
                                    key={attr.id}
                                    onClick={() => addOptionFromAttribute(attr)}
                                  >
                                    <span>{attr.name}</span>
                                    {attr.values.length > 0 && (
                                      <span className="ml-auto pl-3 text-[11px] text-muted-foreground">
                                        {attr.values.length}
                                      </span>
                                    )}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 px-2.5 text-xs"
                            onClick={addOptionGroup}
                          >
                            <Plus className="size-3" />
                            Custom Option
                          </Button>
                        </div>
                      )}
                    </div>

                    {optionGroups.length === 0 ? (
                      <div className="flex flex-col gap-2.5 rounded-xl border border-dashed bg-card p-4 text-xs text-muted-foreground">
                        <div className="flex items-center justify-between gap-2">
                          <span>
                            {activeAttributes.length > 0
                              ? "Pick a saved attribute or add a custom option:"
                              : "Add options like Color or Size to auto-generate variants."}
                          </span>
                          {!readOnly && activeAttributes.length === 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={addOptionGroup}
                            >
                              + Add
                            </Button>
                          )}
                        </div>
                        {!readOnly && activeAttributes.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {activeAttributes.map((attr) => (
                              <Button
                                key={attr.id}
                                type="button"
                                size="sm"
                                variant="secondary"
                                className="h-7 gap-1 px-2.5 text-xs"
                                onClick={() => addOptionFromAttribute(attr)}
                              >
                                <Plus className="size-3" />
                                {attr.name}
                              </Button>
                            ))}
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={addOptionGroup}
                            >
                              + Custom
                            </Button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y overflow-hidden rounded-xl border bg-card">
                        {optionGroups.map((grp, gIdx) => {
                          const isEditing = !readOnly && editingOptionIdx === gIdx;
                          const matchedAttr = activeAttributes.find(
                            (a) =>
                              a.name.trim().toLowerCase() ===
                              grp.name.trim().toLowerCase(),
                          );
                          const unusedPresetVals = matchedAttr
                            ? matchedAttr.values.filter(
                                (pv) =>
                                  !grp.values.some(
                                    (gv) =>
                                      gv.toLowerCase() === pv.toLowerCase(),
                                  ),
                              )
                            : [];

                          if (!isEditing) {
                            return (
                              <div
                                key={gIdx}
                                className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-muted/20"
                              >
                                <button
                                  type="button"
                                  disabled={readOnly}
                                  onClick={() => setEditingOptionIdx(gIdx)}
                                  className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-left"
                                >
                                  <span className="shrink-0 text-sm font-medium">
                                    {grp.name.trim() || `Option ${gIdx + 1}`}
                                  </span>
                                  {grp.values.length > 0 ? (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {grp.values.map((val, vIdx) => (
                                        <Badge
                                          key={`${val}-${vIdx}`}
                                          variant="secondary"
                                          className="font-normal"
                                        >
                                          {val}
                                        </Badge>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">
                                      No values added yet
                                    </span>
                                  )}
                                </button>

                                {!readOnly && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 shrink-0 px-2 text-xs text-muted-foreground"
                                    onClick={() => setEditingOptionIdx(gIdx)}
                                  >
                                    Edit
                                  </Button>
                                )}
                              </div>
                            );
                          }

                          return (
                            <div
                              key={gIdx}
                              className="flex flex-col gap-3 p-4"
                            >
                              <div className="flex flex-col gap-1.5">
                                <Label className="text-xs text-muted-foreground">
                                  Option Name
                                </Label>
                                <Input
                                  value={grp.name}
                                  onChange={(e) => {
                                    const next = optionGroups.map((g, i) =>
                                      i === gIdx
                                        ? { ...g, name: e.target.value }
                                        : g,
                                    );
                                    setOptionGroups(next);
                                  }}
                                  onBlur={() => syncCombinations(optionGroups)}
                                  placeholder="e.g. Color, Size, Material"
                                  className="h-8 w-full text-xs font-medium"
                                />
                              </div>

                              <div className="flex flex-col gap-1.5">
                                <Label className="text-xs text-muted-foreground">
                                  Option Values
                                </Label>
                                <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-transparent px-2.5 py-1.5 text-xs shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
                                  {grp.values.map((val, vIdx) => (
                                    <Badge
                                      key={`${val}-${vIdx}`}
                                      variant="secondary"
                                      className="gap-1 pr-1"
                                    >
                                      <span>{val}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          removeOptionValue(gIdx, vIdx)
                                        }
                                        className="rounded-full p-0.5 hover:bg-muted"
                                        aria-label={`Remove ${val}`}
                                      >
                                        <X className="size-2.5" />
                                      </button>
                                    </Badge>
                                  ))}
                                  <input
                                    type="text"
                                    value={optionInputs[gIdx] ?? ""}
                                    onChange={(e) =>
                                      setOptionInputs((prev) => ({
                                        ...prev,
                                        [gIdx]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" || e.key === ",") {
                                        e.preventDefault();
                                        addOptionValue(
                                          gIdx,
                                          optionInputs[gIdx] ?? "",
                                        );
                                      } else if (
                                        e.key === "Backspace" &&
                                        !(optionInputs[gIdx] ?? "") &&
                                        grp.values.length > 0
                                      ) {
                                        removeOptionValue(
                                          gIdx,
                                          grp.values.length - 1,
                                        );
                                      }
                                    }}
                                    onBlur={() => {
                                      const raw = optionInputs[gIdx] ?? "";
                                      if (raw.trim()) addOptionValue(gIdx, raw);
                                    }}
                                    placeholder={
                                      grp.values.length === 0
                                        ? "Type a value and press Enter (e.g. Red, Blue)"
                                        : "Add value..."
                                    }
                                    className="min-w-[120px] flex-1 bg-transparent py-0.5 text-xs outline-none placeholder:text-muted-foreground"
                                  />
                                </div>

                                {unusedPresetVals.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                    <span className="text-[11px] text-muted-foreground">
                                      Presets:
                                    </span>
                                    {unusedPresetVals.map((pv) => (
                                      <button
                                        key={pv}
                                        type="button"
                                        onClick={() =>
                                          applyPresetValues(gIdx, [pv])
                                        }
                                        className="inline-flex items-center gap-0.5 rounded-md border border-dashed px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                                      >
                                        <Plus className="size-2.5" />
                                        {pv}
                                      </button>
                                    ))}
                                    {unusedPresetVals.length > 1 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          applyPresetValues(
                                            gIdx,
                                            unusedPresetVals,
                                          )
                                        }
                                        className="ml-auto text-[11px] font-medium text-primary hover:underline"
                                      >
                                        Select all ({unusedPresetVals.length})
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center justify-between pt-0.5">
                                <span className="text-[11px] text-muted-foreground">
                                  Press Enter or comma to add values
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {!matchedAttr &&
                                    grp.name.trim().length > 0 &&
                                    grp.values.length > 0 && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        disabled={savingAttrIdx === gIdx}
                                        className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                                        onClick={() =>
                                          void handleSaveGroupAsAttribute(gIdx)
                                        }
                                        title="Save this option to Attributes for reuse"
                                      >
                                        {savingAttrIdx === gIdx ? (
                                          <Loader2 className="size-3 animate-spin" />
                                        ) : (
                                          <BookmarkPlus className="size-3" />
                                        )}
                                        Save preset
                                      </Button>
                                    )}
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    className="size-7 text-muted-foreground hover:text-destructive"
                                    onClick={() => removeOptionGroup(gIdx)}
                                    title="Delete option"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-3 text-xs"
                                    onClick={() => {
                                      const raw = optionInputs[gIdx] ?? "";
                                      if (raw.trim()) {
                                        addOptionValue(gIdx, raw);
                                      } else {
                                        syncCombinations(optionGroups);
                                      }
                                      setEditingOptionIdx(null);
                                    }}
                                  >
                                    Done
                                  </Button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Variant Accordion Cards */}
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Variants ({multiVariants.length})
                      </span>
                      {!readOnly && (
                        <div className="flex items-center gap-1.5">
                          {multiVariants.length > 1 && (
                            <Button
                              type="button"
                              size="sm"
                              variant={showBulkFill ? "secondary" : "outline"}
                              className="h-7 gap-1 px-2.5 text-xs"
                              onClick={() => setShowBulkFill((prev) => !prev)}
                            >
                              <SlidersHorizontal className="size-3" />
                              Bulk fill
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 px-2.5 text-xs"
                            onClick={() => {
                              const template =
                                multiVariants.find(
                                  (v) =>
                                    parseNonNegNumber(v.sellingPrice, 0) > 0,
                                ) ??
                                multiVariants[0] ??
                                singleVariant;
                              const created = makeEmptyVariant({
                                title: `Variant ${multiVariants.length + 1}`,
                                sellingPrice: template.sellingPrice || "0",
                                costPrice: template.costPrice || "0",
                                regularPrice: template.regularPrice || "",
                                weight: template.weight || "",
                                sku: generateSku(
                                  name.trim() || "PRD",
                                  `V${multiVariants.length + 1}`,
                                  skuPrefix,
                                ),
                                isDefault: multiVariants.length === 0,
                              });
                              setMultiVariants((prev) => [...prev, created]);
                              setOpenVariantKey(created.localKey);
                            }}
                          >
                            <Plus className="size-3" />
                            Add Variant
                          </Button>
                        </div>
                      )}
                    </div>

                    {multiVariants.length === 0 && (
                      <div className="rounded-xl border border-dashed bg-card p-4 text-center text-xs text-muted-foreground">
                        Add option values above (such as Size or Color) to
                        auto-generate variants, or click{" "}
                        <span className="font-medium text-foreground">
                          Add Variant
                        </span>{" "}
                        to create one manually.
                      </div>
                    )}

                    {showInitialStock && multiVariants.length > 0 && (
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex flex-col gap-0.5">
                            <Label
                              htmlFor="prod-variants-opening-stock"
                              className="text-xs font-medium"
                            >
                              Opening Stock
                            </Label>
                            <span className="text-xs text-muted-foreground">
                              Set initial branch stock for each variant.
                            </span>
                          </div>
                          <Switch
                            id="prod-variants-opening-stock"
                            checked={addOpeningStock}
                            onCheckedChange={setAddOpeningStock}
                          />
                        </div>
                        {addOpeningStock && orgBranches.length > 1 && (
                          <StockBranchSelectField
                            label="Opening Stock Branch"
                            labelClassName="text-xs text-muted-foreground"
                            value={stockBranchId}
                            branches={orgBranches}
                            onChange={setStockBranchId}
                          />
                        )}
                      </div>
                    )}

                    {!readOnly && showBulkFill && multiVariants.length > 1 && (
                      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3.5">
                        <div
                          className={
                            canViewCost
                              ? "grid gap-2.5 sm:grid-cols-3"
                              : "grid gap-2.5 sm:grid-cols-2"
                          }
                        >
                          {canViewCost && (
                            <div className="flex flex-col gap-1">
                              <Label className="text-xs text-muted-foreground">
                                Cost Price ({currency})
                              </Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="Set for all"
                                value={bulkCost}
                                onChange={(e) => setBulkCost(e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                          )}

                          <div className="flex flex-col gap-1">
                            <Label className="text-xs text-muted-foreground">
                              Selling Price ({currency})
                            </Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="Set for all"
                              value={bulkSelling}
                              onChange={(e) => setBulkSelling(e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <Label className="text-xs text-muted-foreground">
                              Regular Price ({currency})
                            </Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="Optional"
                              value={bulkRegular}
                              onChange={(e) => setBulkRegular(e.target.value)}
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>

                        {(productType === "physical" ||
                          (showInitialStock && addOpeningStock)) && (
                          <div
                            className={
                              productType === "physical" &&
                              showInitialStock &&
                              addOpeningStock
                                ? "grid gap-2.5 sm:grid-cols-2"
                                : "grid gap-2.5"
                            }
                          >
                            {productType === "physical" && (
                              <div className="flex flex-col gap-1">
                                <Label className="text-xs text-muted-foreground">
                                  Weight (kg)
                                </Label>
                                <Input
                                  type="number"
                                  step="0.001"
                                  min="0"
                                  placeholder="0.250"
                                  value={bulkWeight}
                                  onChange={(e) => setBulkWeight(e.target.value)}
                                  className="h-8 text-xs"
                                />
                              </div>
                            )}
                            {showInitialStock && addOpeningStock && (
                              <div className="flex flex-col gap-1">
                                <Label className="text-xs text-muted-foreground">
                                  Opening Qty ({unitShort})
                                </Label>
                                <Input
                                  type="number"
                                  step={allowDecimalUnit ? "0.001" : "1"}
                                  min="0"
                                  placeholder="Set for all"
                                  value={bulkOpeningQty}
                                  onChange={(e) =>
                                    setBulkOpeningQty(e.target.value)
                                  }
                                  className="h-8 text-xs"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                              onClick={() => handleFillMissingCodes("sku")}
                            >
                              <Wand2 className="size-3" />
                              Fill SKUs
                            </Button>
                            {hasInventoryApp && productType === "physical" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                                onClick={() => handleFillMissingCodes("barcode")}
                              >
                                <Sparkles className="size-3" />
                                Fill Barcodes
                              </Button>
                            )}
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={
                              !bulkSelling.trim() &&
                              !bulkCost.trim() &&
                              !bulkRegular.trim() &&
                              !(
                                productType === "physical" && bulkWeight.trim()
                              ) &&
                              !(
                                showInitialStock &&
                                addOpeningStock &&
                                bulkOpeningQty.trim()
                              )
                            }
                            className="h-7 px-3 text-xs"
                            onClick={handleApplyBulk}
                          >
                            Apply to all ({multiVariants.length})
                          </Button>
                        </div>
                      </div>
                    )}

                    {multiVariants.map((mv, idx) => {
                      const isExpanded = openVariantKey === mv.localKey;
                      const sellNum = parseNonNegNumber(mv.sellingPrice, 0);
                      const costNum = parseNonNegNumber(mv.costPrice, 0);
                      const priceDisplay = formatMoney(sellNum, currency);
                      const { marginPct } = computeVariantMargin(
                        costNum,
                        sellNum,
                      );
                      const openingNum = parseNonNegNumber(mv.openingQty, 0);

                      return (
                        <div
                          key={mv.localKey}
                          className="overflow-hidden rounded-xl border bg-card"
                        >
                          {/* Accordion Header */}
                          <div className="flex items-center gap-2 px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenVariantKey((cur) =>
                                  cur === mv.localKey ? null : mv.localKey,
                                )
                              }
                              className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <VariantMiniThumb
                                  imageUrl={mv.image}
                                  file={mv.imageFile}
                                  removed={mv.removeImage}
                                  alt={mv.title.trim() || `Variant ${idx + 1}`}
                                />
                                <span className="truncate text-sm font-medium">
                                  {mv.title.trim() || `Variant ${idx + 1}`}
                                </span>
                                {idx === 0 && (
                                  <Badge
                                    variant="secondary"
                                    className="shrink-0 text-[10px]"
                                  >
                                    Default
                                  </Badge>
                                )}
                                {mv.status === "inactive" && (
                                  <Badge
                                    variant="outline"
                                    className="shrink-0 text-[10px] text-muted-foreground"
                                  >
                                    Inactive
                                  </Badge>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-2.5 text-xs text-muted-foreground">
                                {mv.sku.trim() && (
                                  <span className="hidden font-mono sm:inline">
                                    {mv.sku.trim()}
                                  </span>
                                )}
                                {showInitialStock &&
                                  addOpeningStock &&
                                  openingNum > 0 && (
                                    <span className="font-mono text-foreground/80">
                                      {openingNum} {unitShort}
                                    </span>
                                  )}
                                {canViewCost && sellNum > 0 && (
                                  <span
                                    className={`font-mono ${
                                      marginPct < 0
                                        ? "text-destructive"
                                        : marginPct < 20
                                          ? "text-amber-600 dark:text-amber-400"
                                          : "text-emerald-600 dark:text-emerald-400"
                                    }`}
                                  >
                                    {marginPct.toFixed(1)}%
                                  </span>
                                )}
                                <span className="font-mono font-medium text-foreground">
                                  {priceDisplay}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="size-4" />
                                ) : (
                                  <ChevronDown className="size-4" />
                                )}
                              </div>
                            </button>

                            {!readOnly && (
                              <Button
                                type="button"
                                size="icon-xs"
                                variant="ghost"
                                onClick={() => {
                                  if (multiVariants.length <= 1) {
                                    handleDisableVariants();
                                    return;
                                  }
                                  setMultiVariants((prev) =>
                                    prev.filter(
                                      (r) => r.localKey !== mv.localKey,
                                    ),
                                  );
                                  if (openVariantKey === mv.localKey) {
                                    setOpenVariantKey(null);
                                  }
                                }}
                                title={
                                  multiVariants.length <= 1
                                    ? "Remove variant & switch to single product"
                                    : `Remove ${mv.title}`
                                }
                                aria-label={`Remove ${mv.title}`}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </div>

                          {/* Accordion Body */}
                          {isExpanded && (
                            <div className="flex flex-col gap-3.5 border-t px-4 pb-4 pt-3.5">
                              {/* Variant Image */}
                              <ImageUploadField
                                label="Variant Image"
                                valueUrl={mv.image}
                                file={mv.imageFile}
                                removed={mv.removeImage}
                                maxBytes={4 * 1024 * 1024}
                                hint="Optional variant photo (JPG, PNG, or WEBP up to 4MB)."
                                onChangeFile={(file) =>
                                  updateMultiVariant(mv.localKey, {
                                    imageFile: file,
                                    removeImage: false,
                                  })
                                }
                                onRemove={() =>
                                  updateMultiVariant(mv.localKey, {
                                    imageFile: null,
                                    removeImage: true,
                                  })
                                }
                                onError={setError}
                              />

                              {/* Variant Title (full width) */}
                              <div className="flex flex-col gap-1">
                                <Label className="text-xs text-muted-foreground">
                                  Variant Title
                                </Label>
                                <Input
                                  value={mv.title}
                                  onChange={(e) =>
                                    updateMultiVariant(mv.localKey, {
                                      title: e.target.value,
                                    })
                                  }
                                  placeholder="e.g. Jet Black / M"
                                  className="h-8 w-full text-xs font-medium"
                                />
                              </div>

                              {/* Pricing Row (Cost, Selling, Regular in one row) */}
                              <div
                                className={
                                  canViewCost
                                    ? "grid gap-3 sm:grid-cols-3"
                                    : "grid gap-3 sm:grid-cols-2"
                                }
                              >
                                {canViewCost && (
                                  <div className="flex flex-col gap-1">
                                    <Label className="text-xs text-muted-foreground">
                                      Cost Price ({currency})
                                    </Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={mv.costPrice}
                                      onFocus={selectIfZero}
                                      onChange={(e) =>
                                        updateMultiVariant(mv.localKey, {
                                          costPrice: e.target.value,
                                        })
                                      }
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                )}

                                <div className="flex flex-col gap-1">
                                  <Label className="text-xs text-muted-foreground">
                                    Selling Price ({currency})
                                  </Label>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={mv.sellingPrice}
                                    onFocus={selectIfZero}
                                    onChange={(e) =>
                                      updateMultiVariant(mv.localKey, {
                                        sellingPrice: e.target.value,
                                      })
                                    }
                                    className="h-8 text-xs"
                                  />
                                </div>

                                <div className="flex flex-col gap-1">
                                  <Label className="text-xs text-muted-foreground">
                                    Regular Price ({currency})
                                  </Label>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    placeholder="Optional"
                                    value={mv.regularPrice}
                                    onChange={(e) =>
                                      updateMultiVariant(mv.localKey, {
                                        regularPrice: e.target.value,
                                      })
                                    }
                                    className="h-8 text-xs"
                                  />
                                </div>
                              </div>

                              {canViewCost && (
                                <VariantMarginLine
                                  cost={mv.costPrice}
                                  selling={mv.sellingPrice}
                                  regular={mv.regularPrice}
                                  currency={currency}
                                />
                              )}

                              {/* SKU & Barcode & Weight */}
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div className="flex flex-col gap-1">
                                  <Label className="text-xs text-muted-foreground">
                                    SKU
                                  </Label>
                                  <div className="flex gap-1">
                                    <Input
                                      value={mv.sku}
                                      onChange={(e) =>
                                        updateMultiVariant(mv.localKey, {
                                          sku: e.target.value,
                                        })
                                      }
                                      placeholder="SKU-001"
                                      className="h-8 text-xs"
                                    />
                                    <Button
                                      type="button"
                                      size="icon-sm"
                                      variant="outline"
                                      className="size-8 shrink-0"
                                      title="Generate SKU"
                                      onClick={() =>
                                        updateMultiVariant(mv.localKey, {
                                          sku: generateSku(
                                            name,
                                            mv.title,
                                            skuPrefix,
                                          ),
                                        })
                                      }
                                    >
                                      <Wand2 className="size-3.5" />
                                    </Button>
                                  </div>
                                </div>

                                {hasInventoryApp && productType === "physical" && (
                                  <div className="flex flex-col gap-1">
                                    <Label className="text-xs text-muted-foreground">
                                      Barcode
                                    </Label>
                                    <div className="flex gap-1">
                                      <Input
                                        ref={(el) => {
                                          variantBarcodeRefs.current[
                                            mv.localKey
                                          ] = el;
                                        }}
                                        value={mv.barcode}
                                        onChange={(e) =>
                                          updateMultiVariant(mv.localKey, {
                                            barcode: e.target.value,
                                          })
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key !== "Enter") return;
                                          e.preventDefault();
                                          const nextVariant =
                                            multiVariants[idx + 1];
                                          if (!nextVariant) return;
                                          setOpenVariantKey(nextVariant.localKey);
                                          setTimeout(() => {
                                            const nextInput =
                                              variantBarcodeRefs.current[
                                                nextVariant.localKey
                                              ];
                                            nextInput?.focus();
                                            nextInput?.select();
                                          }, 20);
                                        }}
                                        placeholder="Optional"
                                        className="h-8 text-xs"
                                      />
                                      <Button
                                        type="button"
                                        size="icon-sm"
                                        variant="outline"
                                        className="size-8 shrink-0"
                                        title="Generate Barcode"
                                        onClick={() =>
                                          updateMultiVariant(mv.localKey, {
                                            barcode: generateBarcode(),
                                          })
                                        }
                                      >
                                        <Sparkles className="size-3.5" />
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Weight, Status & Opening Qty */}
                              <div
                                className={
                                  productType === "physical" &&
                                  showInitialStock &&
                                  addOpeningStock
                                    ? "grid gap-3 sm:grid-cols-3"
                                    : "grid gap-3 sm:grid-cols-2"
                                }
                              >
                                {productType === "physical" && (
                                  <div className="flex flex-col gap-1">
                                    <Label className="text-xs text-muted-foreground">
                                      Weight (kg)
                                    </Label>
                                    <Input
                                      type="number"
                                      step="0.001"
                                      min="0"
                                      placeholder="0.250"
                                      value={mv.weight}
                                      onChange={(e) =>
                                        updateMultiVariant(mv.localKey, {
                                          weight: e.target.value,
                                        })
                                      }
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                )}

                                <div className="flex flex-col gap-1">
                                  <Label className="text-xs text-muted-foreground">
                                    Status
                                  </Label>
                                  <Select
                                    value={mv.status}
                                    onValueChange={(val) =>
                                      updateMultiVariant(mv.localKey, {
                                        status:
                                          val === "inactive"
                                            ? "inactive"
                                            : "active",
                                      })
                                    }
                                  >
                                    <SelectTrigger
                                      size="sm"
                                      className="w-full text-xs"
                                    >
                                      <SelectValue>
                                        {mv.status === "inactive"
                                          ? "Inactive"
                                          : "Active"}
                                      </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="active">
                                        Active
                                      </SelectItem>
                                      <SelectItem value="inactive">
                                        Inactive
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>

                                {showInitialStock && addOpeningStock && (
                                  <div className="flex flex-col gap-1">
                                    <Label className="text-xs text-muted-foreground">
                                      Opening Qty ({unitShort})
                                    </Label>
                                    <Input
                                      type="number"
                                      step={allowDecimalUnit ? "0.001" : "1"}
                                      min="0"
                                      placeholder="0"
                                      value={mv.openingQty}
                                      onChange={(e) =>
                                        updateMultiVariant(mv.localKey, {
                                          openingQty: e.target.value,
                                        })
                                      }
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </fieldset>
          </ScrollArea>

          <div className="flex shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-t px-4 py-3.5 sm:px-6 sm:py-4">
            {view === "variants" ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={handleBackToDetails}
                >
                  Done
                </Button>
                {!readOnly && (
                  <Button type="submit" disabled={saving}>
                    {saving && (
                      <Loader2
                        data-icon="inline-start"
                        className="animate-spin"
                      />
                    )}
                    {isEditing
                      ? "Save Product"
                      : isDuplicate
                        ? "Create Duplicate"
                        : "Create Product"}
                  </Button>
                )}
              </>
            ) : (
              <>
                <div>
                  {isEditing &&
                    hasInventoryApp &&
                    productType === "physical" &&
                    workspace && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        disabled={saving}
                        onClick={() => {
                          onOpenChange(false);
                          const query = product?.id
                            ? `?product=${product.id}`
                            : "";
                          navigate(
                            `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/inventory/labels${query}`,
                          );
                        }}
                      >
                        <Printer className="size-3.5" />
                        Print Label
                      </Button>
                    )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => onOpenChange(false)}
                  >
                    {readOnly ? "Close" : "Cancel"}
                  </Button>
                  {!readOnly && (
                    <Button type="submit" disabled={saving}>
                      {saving && (
                        <Loader2
                          data-icon="inline-start"
                          className="animate-spin"
                        />
                      )}
                      {isEditing
                        ? "Save Product"
                        : isDuplicate
                          ? "Create Duplicate"
                          : "Create Product"}
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        </form>
    </>
  );
}
