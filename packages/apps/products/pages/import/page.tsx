import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { navigate } from "xanix";
import { useSync } from "xansync";
import { Auth, orgBranchHref } from "xanos";
import { useUserBranchWorkspace } from "xanos/hooks";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  Checkbox,
  SectionPageHeader,
  Switch,
  toast,
} from "xanos/ui";
import {
  downloadSampleCsv,
  parseProductImportCsv,
  runProductImport,
  validateImportRows,
  type ImportRunResult,
  type RawImportRow,
} from "../../lib/productImport";
import {
  DEFAULT_PRODUCT_SETTINGS,
  getProductSettings,
} from "../../lib/productSettings";

export default function ProductImportPage() {
  const user = Auth.data();
  const workspace = useUserBranchWorkspace();
  const orgId = workspace?.org.id ?? 0;
  const branchId = workspace?.branch.id ?? 0;
  const currency = workspace?.org.currency ?? "BDT";
  const hasInventoryApp = Boolean(
    workspace?.org.installedApps.includes("inventory"),
  );

  const settingsState = useSync(
    () =>
      orgId
        ? getProductSettings(orgId)
        : Promise.resolve(DEFAULT_PRODUCT_SETTINGS),
    [orgId],
  );
  const settings = settingsState.data ?? DEFAULT_PRODUCT_SETTINGS;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [rawRows, setRawRows] = useState<RawImportRow[]>([]);
  const [selectedRowNumbers, setSelectedRowNumbers] = useState<Set<number>>(
    () => new Set(),
  );
  const [createMissingMeta, setCreateMissingMeta] = useState(true);
  const [skipDuplicateSkus, setSkipDuplicateSkus] = useState(true);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [result, setResult] = useState<ImportRunResult | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const validatedRows = useMemo(
    () => validateImportRows(rawRows, settings),
    [rawRows, settings],
  );
  const validCount = useMemo(
    () => validatedRows.filter((r) => r.valid).length,
    [validatedRows],
  );
  const invalidCount = validatedRows.length - validCount;
  const allSelected =
    validatedRows.length > 0 &&
    validatedRows.every((r) => selectedRowNumbers.has(r.rowNumber));

  if (!workspace || !user) return null;

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast.add({ title: "Please upload a .csv file.", type: "error" });
      return;
    }
    const text = await file.text();
    const parsed = parseProductImportCsv(text);
    if (parsed.length === 0) {
      toast.add({
        title: "No data rows found in the CSV file.",
        type: "error",
      });
      return;
    }
    setFileName(file.name);
    setRawRows(parsed);
    setSelectedRowNumbers(new Set());
    setResult(null);
    setProgress({ done: 0, total: 0 });
  };

  const handleReset = () => {
    setFileName("");
    setRawRows([]);
    setSelectedRowNumbers(new Set());
    setResult(null);
    setProgress({ done: 0, total: 0 });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const toggleRow = (rowNumber: number) => {
    setSelectedRowNumbers((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
  };

  const toggleAll = () => {
    if (allSelected) {
      setSelectedRowNumbers(new Set());
    } else {
      setSelectedRowNumbers(new Set(validatedRows.map((r) => r.rowNumber)));
    }
  };

  const removeRow = (rowNumber: number) => {
    setRawRows((prev) => prev.filter((r) => r.rowNumber !== rowNumber));
    setSelectedRowNumbers((prev) => {
      const next = new Set(prev);
      next.delete(rowNumber);
      return next;
    });
  };

  const removeSelected = () => {
    if (selectedRowNumbers.size === 0) return;
    setRawRows((prev) =>
      prev.filter((r) => !selectedRowNumbers.has(r.rowNumber)),
    );
    setSelectedRowNumbers(new Set());
  };

  const removeInvalid = () => {
    const invalidNums = new Set(
      validatedRows.filter((r) => !r.valid).map((r) => r.rowNumber),
    );
    if (invalidNums.size === 0) return;
    setRawRows((prev) => prev.filter((r) => !invalidNums.has(r.rowNumber)));
    setSelectedRowNumbers((prev) => {
      const next = new Set(prev);
      for (const n of invalidNums) next.delete(n);
      return next;
    });
  };

  const handleRunImport = async () => {
    if (validCount === 0 || importing) return;
    setImporting(true);
    setResult(null);
    setProgress({ done: 0, total: validCount });
    try {
      const res = await runProductImport({
        orgId,
        branchId,
        userId: user.id,
        rows: validatedRows,
        settings,
        hasInventoryApp,
        createMissingMeta,
        skipDuplicateSkus,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      setResult(res);
      toast.add({
        title: `Imported ${res.created} product(s)${
          res.skipped > 0 ? `, ${res.skipped} skipped` : ""
        }${res.failed > 0 ? `, ${res.failed} failed` : ""}.`,
        type: res.failed > 0 ? "warning" : "success",
      });
    } catch (err: any) {
      toast.add({
        title: err?.message || "Bulk import failed.",
        type: "error",
      });
    } finally {
      setImporting(false);
    }
  };

  const progressPct =
    progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="flex w-full flex-col gap-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      <SectionPageHeader
        title="Bulk Import"
        description={
          validatedRows.length > 0
            ? `${fileName} · ${validatedRows.length} rows (${validCount} ready${
                invalidCount > 0 ? `, ${invalidCount} invalid` : ""
              })`
            : "Upload a CSV file to add multiple products at once."
        }
        actions={
          validatedRows.length > 0 ? (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={downloadSampleCsv}>
                <Download className="mr-1.5 size-3.5" />
                Template CSV
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleReset}
                disabled={importing}
              >
                <RotateCcw className="mr-1.5 size-3.5" />
                Clear
              </Button>
              <Button
                size="sm"
                disabled={validCount === 0 || importing}
                onClick={() => void handleRunImport()}
              >
                {importing ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Upload className="mr-1.5 size-3.5" />
                )}
                {importing
                  ? `Importing ${progress.done}/${progress.total}`
                  : `Import ${validCount}`}
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* State 1: Centered Upload Card (before file selected) */}
      {validatedRows.length === 0 ? (
        <div className="flex min-h-[60vh] w-full items-center justify-center">
          <Card
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`w-full max-w-md transition-colors ${
              dragOver ? "ring-2 ring-primary" : ""
            }`}
          >
            <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
              <div className="flex size-11 items-center justify-center rounded-lg border bg-muted/50 text-foreground">
                <Upload className="size-5" />
              </div>

              <div className="space-y-1">
                <h2 className="text-base font-semibold">Import products CSV</h2>
                <p className="text-sm text-muted-foreground">
                  Drag and drop your file here, or choose from your computer.
                </p>
              </div>

              <div className="flex w-full items-center justify-center gap-2 pt-1">
                <Button onClick={() => fileInputRef.current?.click()}>
                  Choose CSV file
                </Button>
                <Button variant="outline" onClick={downloadSampleCsv}>
                  <Download className="mr-1.5 size-4" />
                  Template
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                Required columns: name, sellingPrice
              </p>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* State 2: Full-width Product Preview Table */
        <div className="flex w-full flex-col gap-4">
          {result && (
            <Alert variant={result.failed > 0 ? "destructive" : "default"}>
              {result.failed > 0 ? (
                <AlertCircle className="size-4" />
              ) : (
                <CheckCircle2 className="size-4 text-emerald-600" />
              )}
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  {result.created} created · {result.skipped} skipped ·{" "}
                  {result.failed} failed
                </span>
                <div className="flex items-center gap-2">
                  <Button size="xs" variant="outline" onClick={handleReset}>
                    New Import
                  </Button>
                  <Button
                    size="xs"
                    onClick={() =>
                      navigate(
                        `${orgBranchHref(workspace.org.oid, workspace.branch.bid)}/products/list`,
                      )
                    }
                  >
                    All Products
                  </Button>
                </div>
              </AlertDescription>
              {result.errors.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs">
                  {result.errors.slice(0, 8).map((err) => (
                    <li key={`${err.rowNumber}-${err.name}`}>
                      Row {err.rowNumber} ({err.name}): {err.reason}
                    </li>
                  ))}
                </ul>
              )}
            </Alert>
          )}

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {selectedRowNumbers.size > 0 && (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={importing}
                  onClick={removeSelected}
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Remove Selected ({selectedRowNumbers.size})
                </Button>
              )}
              {invalidCount > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={importing}
                  onClick={removeInvalid}
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Remove Invalid ({invalidCount})
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={importing}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-1.5 size-3.5" />
                Change File
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs">
              <label className="flex cursor-pointer items-center gap-2">
                <Switch
                  checked={createMissingMeta}
                  onCheckedChange={setCreateMissingMeta}
                  disabled={importing}
                />
                <span className="text-muted-foreground">
                  Create missing categories/brands/units
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <Switch
                  checked={skipDuplicateSkus}
                  onCheckedChange={setSkipDuplicateSkus}
                  disabled={importing}
                />
                <span className="text-muted-foreground">
                  Skip duplicate SKUs
                </span>
              </label>
            </div>
          </div>

          {importing && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* Full-width table matching All Products style */}
          <div className="w-full overflow-hidden rounded-xl border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={toggleAll}
                        aria-label="Select all rows"
                      />
                    </th>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">SKU</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Brand</th>
                    <th className="px-4 py-3 text-right font-medium">
                      Price ({currency})
                    </th>
                    {hasInventoryApp && (
                      <th className="px-4 py-3 text-right font-medium">
                        Stock
                      </th>
                    )}
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="w-12 px-4 py-3 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {validatedRows.map((row) => {
                    const isSelected = selectedRowNumbers.has(row.rowNumber);
                    return (
                      <tr
                        key={row.rowNumber}
                        className={
                          !row.valid
                            ? "bg-destructive/5"
                            : isSelected
                              ? "bg-muted/40"
                              : "hover:bg-muted/20"
                        }
                      >
                        <td className="px-4 py-3">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleRow(row.rowNumber)}
                            aria-label={`Select row ${row.rowNumber}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">
                            {row.parsed.name || "—"}
                          </div>
                          {row.valid ? (
                            row.parsed.shortDescription && (
                              <div className="line-clamp-1 max-w-xs text-xs text-muted-foreground">
                                {row.parsed.shortDescription}
                              </div>
                            )
                          ) : (
                            <div className="mt-0.5 text-xs text-destructive">
                              {row.errors.join(" · ")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs capitalize text-muted-foreground">
                          {row.parsed.productType}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                          {row.parsed.sku ||
                            (settings.autoGenerateSku ? "Auto" : "—")}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {row.parsed.category || "—"}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {row.parsed.brand || "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs">
                          {row.parsed.sellingPrice.toLocaleString()}
                        </td>
                        {hasInventoryApp && (
                          <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground">
                            {row.parsed.productType === "physical"
                              ? row.parsed.openingStock
                              : "—"}
                          </td>
                        )}
                        <td className="px-4 py-3">
                          {row.valid ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] capitalize"
                            >
                              {row.parsed.status}
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="text-[10px]">
                              Invalid
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            disabled={importing}
                            aria-label={`Remove row ${row.rowNumber}`}
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => removeRow(row.rowNumber)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
