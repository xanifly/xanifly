import { orgBranchHref } from "@/lib/utils";
import { getDhakaDayRange } from "./dateContext";
import { AiMemoryModel } from "xanos/db";
import { collectAppAiCatalog } from "./toolRegistry";
import type { AiToolDefinition, AiUiCard } from "./types";

function resolveSchemaKey(
  inputKey: string,
  schema: Record<string, any>,
): string | null {
  if (inputKey in schema) return inputKey;
  const norm = inputKey.toLowerCase().replace(/_/g, "");
  for (const col of Object.keys(schema)) {
    if (col.toLowerCase().replace(/_/g, "") === norm) return col;
  }
  return null;
}

function getRelationTargetTable(def: any): string | null {
  if (!def) return null;
  if (typeof def?.relation?.table === "string") return def.relation.table;
  if (typeof def?._relationModel?.table === "string") return def._relationModel.table;
  if (typeof def?.to === "string") return def.to;
  if (typeof def?.schema === "function") {
    try {
      const inst = new def.schema();
      if (typeof inst?.table === "string") return inst.table;
    } catch {
      return null;
    }
  }
  return null;
}

async function sanitizeForeignKeys(
  row: Record<string, any>,
  schema: Record<string, any>,
  models: Map<string, { appId: string; canonicalName: string; model: any }>,
  skipKeys: Set<string>,
  orgId: number,
) {
  for (const [col, def] of Object.entries(schema)) {
    if (skipKeys.has(col)) continue;
    const val = row[col];
    if (val === undefined || val === null) continue;
    const relTable = getRelationTargetTable(def);
    if (!relTable) continue;
    const relHit = models.get(relTable);
    if (!relHit) continue;
    const numId = Number(val);
    if (!Number.isFinite(numId) || numId <= 0) {
      row[col] = null;
      continue;
    }
    const relWhere: Record<string, any> = { id: numId };
    if ("organization" in (relHit.model.schema ?? {})) {
      relWhere.organization = orgId;
    }
    const exists = await relHit.model.count(relWhere);
    if (!exists) {
      row[col] = null;
    }
  }
}

function describeModelSchema(schema: Record<string, any>) {
  const fields: Record<string, any> = {};
  const requiredFields: string[] = [];
  const autoCols = new Set([
    "id",
    "organization",
    "branch",
    "createdBy",
    "createdAt",
    "updatedAt",
  ]);
  for (const [col, def] of Object.entries(schema ?? {})) {
    const d = def as any;
    const meta = d?.meta ?? {};
    const kind = meta.kind ?? (typeof d?.type === "string" ? d.type : typeof d);
    const isNullable = meta.nullable === true;
    const hasDefault = Boolean(
      meta.hasDefault === true ||
        meta.defaultValue !== undefined ||
        d?.defaultValue !== undefined,
    );
    const isRequired =
      !autoCols.has(col) &&
      kind !== "id" &&
      kind !== "many" &&
      !isNullable &&
      !hasDefault;

    const info: Record<string, any> = {
      type: kind,
    };
    if (isNullable) info.nullable = true;
    if (isRequired) {
      info.required = true;
      requiredFields.push(col);
    }
    if (hasDefault) info.hasDefault = true;
    const enumVals = Array.isArray(meta.enumValues)
      ? meta.enumValues
      : Array.isArray(d?.values)
        ? d.values
        : Array.isArray(d?.enum)
          ? d.enum
          : null;
    if (enumVals) info.enum = enumVals;
    const relTable = getRelationTargetTable(d);
    if (relTable) {
      info.relation = relTable;
    }
    fields[col] = info;
  }
  return { fields, requiredFields };
}

function parseJsonObject(raw: unknown): Record<string, any> | undefined {
  if (!raw) return undefined;
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, any>;
  }
  try {
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, any>)
      : undefined;
  } catch {
    return undefined;
  }
}

function parseJsonArray<T = any>(raw: unknown): T[] | undefined {
  if (!raw) return undefined;
  if (Array.isArray(raw)) return raw as T[];
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? (parsed as T[]) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The 6 clean universal AI tools powered dynamically by every app's `config.ai`:
 *   1. get_schema         -> inspects any app's `ai.models`
 *   2. query              -> executes native Xansql on any app's `ai.models`
 *   3. navigate           -> resolves any app's `ai.navigate` by name
 *   4. action             -> runs or opens drawer for any app's `ai.actions`
 *   5. show_card          -> renders live visual UI cards (stat/list/picker)
 *   6. get_workspace_info -> org name, currency, role
 */
export const coreAiTools: readonly AiToolDefinition[] = [
  {
    name: "get_schema",
    description:
      "Read the exact Xansql schema (columns, types, nullable, enums, relations) of any registered model across all apps. Omit `model` to list all available models.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        model: {
          type: "string",
          description: "Exact model name (e.g. orders, products, product_variants, inventory_stocks, customers). Omit to list all models.",
        },
      },
    },
    execute(args, ctx) {
      const { canonicalModels, models } = collectAppAiCatalog(ctx.permissions);
      const requested = String(args.model ?? "").trim();

      if (!requested) {
        const list = Array.from(canonicalModels.entries()).map(([name, info]) => ({
          model: name,
          app: info.appId,
          columns: Object.keys(info.model?.schema ?? {}),
        }));
        return {
          ok: true,
          message: `Found ${list.length} registered models.`,
          data: { count: list.length, models: list },
        };
      }

      const hit = models.get(requested);
      if (!hit) {
        return {
          ok: false,
          message: `Model "${requested}" not found. Available: ${Array.from(canonicalModels.keys()).join(", ")}`,
        };
      }

      const { fields, requiredFields } = describeModelSchema(
        hit.model?.schema ?? {},
      );
      return {
        ok: true,
        message: `Schema for ${hit.canonicalName} (${hit.appId}). Required on create: ${requiredFields.join(", ") || "none"}.`,
        data: {
          model: hit.canonicalName,
          app: hit.appId,
          table: hit.model?.table,
          requiredFields,
          fields,
        },
      };
    },
  },
  {
    name: "query",
    description:
      'Execute a native Xansql ORM query on ANY registered model from any app. NO raw SQL! Pass `model`, `action` (find | count | sum | avg | min | max), optional `column` (for sum/avg/min/max), and `query` JSON matching Xansql FindArgs: {"where":{...},"select":{...},"order":{"id":"desc"},"limit":{"take":20,"skip":0}}. Organization filter is auto-injected.',
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        model: {
          type: "string",
          description: "Exact registered model name (call get_schema if unsure).",
        },
        action: {
          type: "string",
          description: "Xansql method: find (default), count, sum, avg, min, or max.",
          enum: ["find", "count", "sum", "avg", "min", "max"],
        },
        column: {
          type: "string",
          description: "Required for sum/avg/min/max: numeric column name.",
        },
        query: {
          type: "string",
          description:
            'Xansql JSON object, e.g. {"where":{"status":"pending"},"order":{"id":"desc"},"limit":{"take":20,"skip":0}}.',
        },
      },
      required: ["model"],
    },
    async execute(args, ctx) {
      const { models } = collectAppAiCatalog(ctx.permissions);
      const modelName = String(args.model ?? "").trim();
      const hit = models.get(modelName);
      if (!hit) {
        return {
          ok: false,
          message: `Model "${modelName}" not found. Call get_schema to see available models.`,
        };
      }

      const resolvedName = hit.canonicalName;
      const target = hit.model;
      const action = String(args.action ?? "find").trim().toLowerCase();
      const queryObj = parseJsonObject(args.query) ?? {};
      const where: Record<string, any> =
        queryObj.where && typeof queryObj.where === "object"
          ? { ...queryObj.where }
          : {};

      if ("organization" in (target.schema ?? {})) {
        where.organization = ctx.orgId;
      }

      try {
        if (action === "count") {
          const count = await target.count(where);
          return {
            ok: true,
            message: `${resolvedName} count: ${count}`,
            data: { model: resolvedName, action: "count", count: Number(count ?? 0) },
          };
        }

        if (
          action === "sum" ||
          action === "avg" ||
          action === "min" ||
          action === "max"
        ) {
          const column = String(args.column ?? "").trim();
          if (!column || !(column in (target.schema ?? {}))) {
            return {
              ok: false,
              message: `Column "${column}" does not exist on ${modelName}. Call get_schema first.`,
            };
          }
          const value = await target[action](column, where);
          return {
            ok: true,
            message: `${modelName}.${action}(${column}) = ${value ?? 0}`,
            data: {
              model: modelName,
              action,
              column,
              value: value !== null && value !== undefined ? Number(value) : 0,
            },
          };
        }

        const rawLimit = queryObj.limit;
        const take =
          typeof rawLimit === "object" && rawLimit !== null
            ? Math.min(50, Math.max(1, Number((rawLimit as any).take ?? 20) || 20))
            : Math.min(50, Math.max(1, Number(rawLimit ?? 20) || 20));
        const skip =
          typeof rawLimit === "object" && rawLimit !== null
            ? Math.max(0, Number((rawLimit as any).skip ?? 0) || 0)
            : 0;

        const findArgs: Record<string, any> = {
          ...queryObj,
          where,
          limit: { take, skip },
        };
        if (findArgs.orderBy && !findArgs.order) {
          findArgs.order = findArgs.orderBy;
          delete findArgs.orderBy;
        }
        const rows = await target.find(findArgs);
        return {
          ok: true,
          message: `Found ${Array.isArray(rows) ? rows.length : 0} record(s) in ${modelName}.`,
          data: {
            model: modelName,
            action: "find",
            count: Array.isArray(rows) ? rows.length : 0,
            rows,
          },
        };
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error
              ? err.message
              : `Xansql ${action} failed on ${modelName}.`,
        };
      }
    },
  },
  {
    name: "mutate",
    description:
      'Create or update records on ANY registered model using native Xansql (ALWAYS shows ONE Confirm Card first; delete is disabled). Supports optional `children` for atomic parent+child creation (e.g. orders + order_items, purchases + purchase_items). Call `get_schema` first so every field name & enum matches exactly. Organization, branch, and createdBy are auto-injected.',
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Confirm action",
    buildConfirmationPreview(args) {
      const action = String(args.action ?? "update").toLowerCase() === "create" ? "Create" : "Update";
      const model = String(args.model ?? "").replace(/_/g, " ").trim();
      const dataObj = parseJsonObject(args.data) ?? {};
      const whereObj = parseJsonObject(args.where) ?? {};
      const recordLabel = String(
        dataObj.name ??
          dataObj.title ??
          dataObj.orderNumber ??
          dataObj.shipmentNumber ??
          whereObj.orderNumber ??
          whereObj.shipmentNumber ??
          whereObj.name ??
          "",
      ).trim();
      const fields = Object.entries(dataObj)
        .filter(([k]) => !["organization", "branch", "createdBy", "id"].includes(k))
        .slice(0, 8)
        .map(([k, v]) => ({
          label: k
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .replace(/_/g, " ")
            .replace(/\b\w/g, (m) => m.toUpperCase()),
          after: typeof v === "object" ? JSON.stringify(v) : String(v ?? ""),
        }));
      return {
        title: model
          ? `${action} ${model.replace(/s$/, "").replace(/\b\w/g, (m) => m.toUpperCase())}`
          : `${action} Record`,
        recordLabel: recordLabel || undefined,
        fields: fields.length > 0 ? fields : undefined,
        confirmLabel: "Confirm",
      };
    },
    parameters: {
      type: "object",
      properties: {
        model: {
          type: "string",
          description: "Exact registered model name (e.g. orders, customers, products, purchases, finance_transactions).",
        },
        action: {
          type: "string",
          description: "Write operation: create or update (delete is not allowed).",
          enum: ["create", "update"],
        },
        where: {
          type: "string",
          description:
            'Required for update: Xansql JSON filter object (e.g. {"id":12} or {"orderNumber":"ORD-261225-1234"}).',
        },
        data: {
          type: "string",
          description:
            'JSON object of fields to set on the parent record (e.g. {"status":"confirmed"} or {"customerName":"Rahim","subtotal":1000,"grandTotal":1000,"dueAmount":1000}).',
        },
        children: {
          type: "string",
          description:
            'Optional JSON array for parent+child (supports nested grandchildren!) creates: [{"model":"order_items","foreignKey":"order","rows":[{"productName":"Shirt","quantity":2,"unitPrice":500,"lineTotal":1000}]}] or for products with price+stock: [{"model":"product_variants","foreignKey":"product","rows":[{"sku":"SKU-1","salePrice":600,"children":[{"model":"inventory_stocks","foreignKey":"variant","rows":[{"quantity":15}]}]}]}]. The server links each child/grandchild to its parent ID automatically.',
        },
      },
      required: ["model", "action", "data"],
    },
    async execute(args, ctx) {
      const { models } = collectAppAiCatalog(ctx.permissions);
      const modelName = String(args.model ?? "").trim();
      const hit = models.get(modelName);
      if (!hit) {
        return {
          ok: false,
          message: `Model "${modelName}" not found. Available models: ${Array.from(collectAppAiCatalog(ctx.permissions).canonicalModels.keys()).join(", ")}.`,
        };
      }

      const resolvedName = hit.canonicalName;
      const target = hit.model;
      const schema = (target.schema ?? {}) as Record<string, any>;
      const action = String(args.action ?? "").trim().toLowerCase();

      if (action !== "create" && action !== "update") {
        return {
          ok: false,
          message: 'Only "create" and "update" are supported by mutate.',
        };
      }

      const rawData = parseJsonObject(args.data);
      if (!rawData || Object.keys(rawData).length === 0) {
        return {
          ok: false,
          message: "Please provide a valid non-empty JSON object for `data`.",
        };
      }

      const IMMUTABLE_COLS = new Set([
        "id",
        "organization",
        "createdAt",
        "updatedAt",
        "createdBy",
      ]);

      // Filter to real schema columns (accepting snake_case or camelCase)
      // and never allow overriding immutable system columns.
      const cleanData: Record<string, any> = {};
      for (const [k, v] of Object.entries(rawData)) {
        const col = resolveSchemaKey(k, schema);
        if (!col || IMMUTABLE_COLS.has(col)) continue;
        cleanData[col] = v;
      }

      if (Object.keys(cleanData).length === 0) {
        return {
          ok: false,
          message: `No valid writable columns found for ${resolvedName}. Valid columns: ${Object.keys(schema).filter((c) => !IMMUTABLE_COLS.has(c)).join(", ")}.`,
        };
      }

      // Validate enum values upfront before touching the database
      for (const [col, val] of Object.entries(cleanData)) {
        if (val === null || val === undefined) continue;
        const d = schema[col] as any;
        const allowed: readonly unknown[] | null = Array.isArray(d?.meta?.enumValues)
          ? d.meta.enumValues
          : Array.isArray(d?.values)
            ? d.values
            : null;
        if (allowed && !allowed.includes(val)) {
          return {
            ok: false,
            message: `Invalid value "${String(val)}" for ${resolvedName}.${col}. Allowed: ${allowed.join(", ")}.`,
          };
        }
      }

      try {
        if (action === "create") {
          if ("organization" in schema) {
            cleanData.organization = ctx.orgId;
          }
          if ("branch" in schema && ctx.branchId && cleanData.branch === undefined) {
            cleanData.branch = ctx.branchId;
          }
          if ("createdBy" in schema && ctx.userId && cleanData.createdBy === undefined) {
            cleanData.createdBy = ctx.userId;
          }
          // Auto-generate missing document numbers using Asia/Dhaka date (never UTC!)
          const datePart = getDhakaDayRange(0).ymd.slice(2).replace(/-/g, "");
          const randPart = String(Math.floor(1000 + Math.random() * 9000));
          for (const [col, def] of Object.entries(schema)) {
            if (cleanData[col] !== undefined && cleanData[col] !== null && String(cleanData[col]).trim() !== "") {
              continue;
            }
            const d = def as any;
            const isNullable = d?.meta?.nullable === true;
            if (!isNullable && /^[a-z]+Number$/i.test(col)) {
              const prefix = col.replace(/Number$/i, "").slice(0, 3).toUpperCase();
              cleanData[col] = `${prefix}-${datePart}-${randPart}`;
            }
          }
          // Pre-check required fields before calling Xansql create
          const { requiredFields } = describeModelSchema(schema);
          const missing = requiredFields.filter(
            (col) =>
              cleanData[col] === undefined ||
              cleanData[col] === null ||
              (typeof cleanData[col] === "string" && cleanData[col].trim() === ""),
          );
          if (missing.length > 0) {
            return {
              ok: false,
              message: `Missing required field(s) for ${resolvedName}: ${missing.join(", ")}.`,
            };
          }

          // Recursive helper to prepare & pre-validate nested child batches BEFORE creating the parent row (no orphan parents!)
          type RawChildBatch = {
            model?: string;
            foreignKey?: string;
            rows?: Array<Record<string, any>>;
          };
          type PreparedChildRow = {
            data: Record<string, any>;
            nested: PreparedBatch[];
          };
          type PreparedBatch = {
            childHit: { appId: string; canonicalName: string; model: any };
            fk: string;
            rows: PreparedChildRow[];
          };

          const prepareBatches = async (
            rawBatches: RawChildBatch[] | null | undefined,
            parentFkNames: Set<string>,
          ): Promise<{ ok: true; batches: PreparedBatch[] } | { ok: false; message: string }> => {
            const out: PreparedBatch[] = [];
            if (!Array.isArray(rawBatches) || rawBatches.length === 0) {
              return { ok: true, batches: out };
            }

            for (const batch of rawBatches) {
              const childName = String(batch?.model ?? "").trim();
              const rawFk = String(batch?.foreignKey ?? "").trim();
              const childRows = Array.isArray(batch?.rows) ? batch.rows : [];
              if (!childName || !rawFk || childRows.length === 0) continue;

              const childHit = models.get(childName);
              if (!childHit) {
                return { ok: false, message: `Child model "${childName}" not found.` };
              }
              const childSchema = (childHit.model.schema ?? {}) as Record<string, any>;
              const fk = resolveSchemaKey(rawFk, childSchema);
              if (!fk) {
                return {
                  ok: false,
                  message: `Foreign key "${rawFk}" does not exist on ${childHit.canonicalName}.`,
                };
              }

              const { requiredFields: childRequired } = describeModelSchema(childSchema);
              const preparedRows: PreparedChildRow[] = [];

              for (const rawChild of childRows) {
                if (!rawChild || typeof rawChild !== "object") continue;
                const nestedRaw = Array.isArray(rawChild.children)
                  ? (rawChild.children as RawChildBatch[])
                  : typeof rawChild.children === "string"
                    ? parseJsonArray<RawChildBatch>(rawChild.children)
                    : null;

                const cleanChild: Record<string, any> = {};
                for (const [ck, cv] of Object.entries(rawChild)) {
                  if (ck === "children") continue;
                  const col = resolveSchemaKey(ck, childSchema);
                  if (!col || IMMUTABLE_COLS.has(col)) continue;
                  cleanChild[col] = cv;
                }
                if ("organization" in childSchema) {
                  cleanChild.organization = ctx.orgId;
                }
                if ("branch" in childSchema && ctx.branchId && cleanChild.branch === undefined) {
                  cleanChild.branch = ctx.branchId;
                }

                // Required check excludes the direct FK + any ancestor FKs that will be inherited automatically
                const excludedFks = new Set([...parentFkNames, fk]);
                const missingChild = childRequired.filter(
                  (col) =>
                    !excludedFks.has(col) &&
                    (cleanChild[col] === undefined ||
                      cleanChild[col] === null ||
                      (typeof cleanChild[col] === "string" && cleanChild[col].trim() === "")),
                );
                if (missingChild.length > 0) {
                  return {
                    ok: false,
                    message: `Missing required field(s) for ${childHit.canonicalName}: ${missingChild.join(", ")}.`,
                  };
                }

                await sanitizeForeignKeys(
                  cleanChild,
                  childSchema,
                  models,
                  new Set(["organization", "createdBy", ...excludedFks]),
                  ctx.orgId,
                );

                // Inherit ancestor FK name hint for grandchildren (e.g. product_variants -> inventory_stocks inherits `product`)
                const nextAncestors = new Set(excludedFks);
                if (fk === "product" || childHit.canonicalName === "products") {
                  nextAncestors.add("product");
                }
                const nestedRes = await prepareBatches(nestedRaw, nextAncestors);
                if (!nestedRes.ok) return nestedRes;

                preparedRows.push({ data: cleanChild, nested: nestedRes.batches });
              }

              if (preparedRows.length > 0) {
                out.push({ childHit, fk, rows: preparedRows });
              }
            }
            return { ok: true, batches: out };
          };

          const childBatches = parseJsonArray<RawChildBatch>(args.children);
          const rootAncestorFks = new Set<string>();
          if (resolvedName === "products") rootAncestorFks.add("product");
          const preparedRes = await prepareBatches(childBatches, rootAncestorFks);
          if (!preparedRes.ok) {
            return { ok: false, message: preparedRes.message };
          }
          const preparedBatches = preparedRes.batches;

          await sanitizeForeignKeys(
            cleanData,
            schema,
            models,
            new Set(["organization", "createdBy"]),
            ctx.orgId,
          );

          // Upsert guard for inventory_stocks: absolute set instead of duplicate additive row
          if (
            resolvedName === "inventory_stocks" &&
            cleanData.organization &&
            cleanData.branch &&
            cleanData.variant
          ) {
            const existingStock = await target.findOne({
              where: {
                organization: cleanData.organization,
                branch: cleanData.branch,
                variant: cleanData.variant,
              },
            });
            if (existingStock?.id) {
              await target.update({
                where: { id: existingStock.id },
                data: cleanData,
              });
              return {
                ok: true,
                message: "Stock updated.",
                data: { parent: { ...existingStock, ...cleanData }, upserted: true },
              };
            }
          }

          const created = await target.create({ data: cleanData });
          const row = Array.isArray(created) ? created[0] : created;
          const parentId = row?.id;

          const insertBatches = async (
            batches: PreparedBatch[],
            ancestors: Record<string, number>,
            directParentId: number,
          ): Promise<number> => {
            let count = 0;
            for (const batch of batches) {
              const childSchema = (batch.childHit.model.schema ?? {}) as Record<string, any>;
              for (const item of batch.rows) {
                const payload: Record<string, any> = { ...item.data };
                // Fill inherited ancestor FKs (e.g. `product` on `inventory_stocks`)
                for (const [ak, av] of Object.entries(ancestors)) {
                  if (ak in childSchema && payload[ak] === undefined) {
                    payload[ak] = av;
                  }
                }
                payload[batch.fk] = directParentId;

                let createdChildId: number | undefined;
                if (
                  batch.childHit.canonicalName === "inventory_stocks" &&
                  payload.organization &&
                  payload.branch &&
                  payload.variant
                ) {
                  const existingStock = await batch.childHit.model.findOne({
                    where: {
                      organization: payload.organization,
                      branch: payload.branch,
                      variant: payload.variant,
                    },
                  });
                  if (existingStock?.id) {
                    await batch.childHit.model.update({
                      where: { id: existingStock.id },
                      data: payload,
                    });
                    createdChildId = existingStock.id;
                  } else {
                    const createdChild = await batch.childHit.model.create({ data: payload });
                    const childRow = Array.isArray(createdChild) ? createdChild[0] : createdChild;
                    createdChildId = childRow?.id;
                  }
                } else {
                  const createdChild = await batch.childHit.model.create({ data: payload });
                  const childRow = Array.isArray(createdChild) ? createdChild[0] : createdChild;
                  createdChildId = childRow?.id;
                }
                count += 1;

                if (createdChildId && item.nested.length > 0) {
                  const nextAncestors: Record<string, number> = {
                    ...ancestors,
                    [batch.fk]: directParentId,
                  };
                  await insertBatches(item.nested, nextAncestors, createdChildId);
                }
              }
            }
            return count;
          };

          let childrenCreated = 0;
          if (parentId && preparedBatches.length > 0) {
            const initialAncestors: Record<string, number> = {};
            if (resolvedName === "products") initialAncestors.product = parentId;
            childrenCreated = await insertBatches(preparedBatches, initialAncestors, parentId);
            // Keep parent `itemsCount` accurate when direct child items are created
            if ("itemsCount" in schema && childrenCreated > 0) {
              await target.update({
                where: { id: parentId },
                data: { itemsCount: childrenCreated },
              });
            }
          }

          return {
            ok: true,
            message:
              childrenCreated > 0
                ? `Created with ${childrenCreated} child item(s).`
                : "Created.",
            data: { parent: row ?? cleanData, childrenCreated },
          };
        }

        // action === "update"
        const whereObj = parseJsonObject(args.where);
        if (!whereObj || Object.keys(whereObj).length === 0) {
          return {
            ok: false,
            message:
              'Update requires a non-empty `where` filter (e.g. {"id":12}).',
          };
        }
        const safeWhere: Record<string, any> = {};
        for (const [wk, wv] of Object.entries(whereObj)) {
          const col = resolveSchemaKey(wk, schema) ?? wk;
          safeWhere[col] = wv;
        }
        if ("organization" in schema) {
          safeWhere.organization = ctx.orgId;
        }

        // Safety guard: verify exact affected row count before mutating
        const matchCount = Number(await target.count(safeWhere) ?? 0);
        if (matchCount === 0) {
          return {
            ok: false,
            message: `No matching record found in ${resolvedName}.`,
          };
        }
        if (matchCount > 5) {
          return {
            ok: false,
            message: `Safety block: this update would modify ${matchCount} rows in ${resolvedName}. Narrow \`where\` to specific record(s) (max 5 at a time).`,
          };
        }

        await sanitizeForeignKeys(
          cleanData,
          schema,
          models,
          new Set(["organization", "createdBy"]),
          ctx.orgId,
        );

        const updated = await target.update({
          where: safeWhere,
          data: cleanData,
        });
        const count = Array.isArray(updated) ? updated.length : matchCount;
        return {
          ok: true,
          message:
            count > 1 ? `Updated ${count} records.` : "Updated.",
          data: { model: resolvedName, count, updated: cleanData },
        };
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error
              ? err.message
              : `Xansql ${action} failed on ${resolvedName}.`,
        };
      }
    },
  },
  {
    name: "navigate",
    description:
      "Navigate to a named page registered in any app's `config.ai.navigate` (or a settings page like settings/integrations). ONLY call this when the user explicitly asks to open or go to a page.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description:
            "Exact navigation name (e.g. orders_list, orders_pending, customers_list, products_list, inventory_stock, settings_integrations).",
        },
        query: {
          type: "string",
          description: "Optional query string without leading ?, e.g. search=rahim.",
        },
      },
      required: ["name"],
    },
    execute(args, ctx) {
      const { navigate } = collectAppAiCatalog(ctx.permissions);
      const name = String(args.name ?? "").trim();
      const query = String(args.query ?? "")
        .trim()
        .replace(/^\?/, "");
      const base =
        ctx.orgOid && ctx.branchBid
          ? orgBranchHref(ctx.orgOid, ctx.branchBid)
          : "";

      // Built-in dashboard + settings routes
      const builtIn: Record<string, string> = {
        dashboard: "",
        settings: "/settings",
        settings_branches: "/settings/branches",
        settings_team: "/settings/team",
        settings_dock: "/settings/dock",
        settings_solutions: "/settings/solutions",
        settings_apps: "/settings/apps",
        settings_integrations: "/settings/integrations",
        settings_ai_assistant: "/settings/ai-assistant",
      };

      const registered = navigate.get(name)?.item.url;
      const relUrl = registered ?? builtIn[name];
      if (relUrl === undefined) {
        const available = [
          ...Object.keys(builtIn),
          ...Array.from(navigate.keys()),
        ].join(", ");
        return {
          ok: false,
          message: `Unknown route name "${name}". Available: ${available}`,
        };
      }

      const path = `${base}${relUrl}` || "/";
      const href = query ? `${path}?${query}` : path;
      return {
        ok: true,
        message: `Navigated to ${name}.`,
        action: { type: "navigate", href, label: name },
      };
    },
  },
  {
    name: "action",
    description:
      "Trigger a registered action from any app's `config.ai.actions` (e.g. create_order, create_customer, create_product, adjust_stock, create_invoice, create_shipment, record_transaction, etc.). Opens its drawer or executes its handler with user permission checks.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Exact registered action name.",
        },
        argsJson: {
          type: "string",
          description: "Optional JSON string of arguments matching the action's parameters.",
        },
      },
      required: ["name"],
    },
    async execute(args, ctx) {
      const { actions } = collectAppAiCatalog(ctx.permissions);
      const name = String(args.name ?? "").trim();
      const BLOCKED_DIRECT_ACTIONS = new Set([
        "create_order",
        "create_product",
        "create_shipment",
        "set_stock",
        "update_product_status",
        "confirm_order",
        "cancel_order",
        "cancel_shipment",
      ]);
      if (BLOCKED_DIRECT_ACTIONS.has(name)) {
        return {
          ok: false,
          message: `Action "${name}" MUST be called via its dedicated confirmed tool "${name}" (never via action()).`,
        };
      }
      const hit = actions.get(name);
      if (!hit) {
        return {
          ok: false,
          message: `Action "${name}" not found. Available: ${Array.from(actions.keys()).join(", ")}`,
        };
      }

      const item = hit.item;
      const parsedArgs = parseJsonObject(args.argsJson ?? args.args) ?? {};

      // Security gate: NEVER silently execute write handlers without a Confirm Card!
      if (item.execute) {
        if (item.requiresConfirmation) {
          return {
            ok: false,
            message: `Action "${name}" requires user confirmation. Call the tool "${name}" directly so the Confirm Card is shown.`,
          };
        }
        return item.execute(parsedArgs, ctx);
      }

      if (item.drawer) {
        return {
          ok: true,
          message: `Opened ${item.name} (${item.drawer}).`,
          action: {
            type: "open_drawer",
            drawerId: item.drawer,
            props: parsedArgs,
            label: item.name,
          },
        };
      }

      return { ok: false, message: `Action "${name}" has no drawer or execute handler.` };
    },
  },
  {
    name: "show_card",
    description:
      "Present a clean floating visual UI card right above the corner voice bubble WITHOUT navigating away from the current page! Use `stat` for KPI numbers (sales, stock value, counts), `list` for compact results (pending orders, low stock), and `picker` when the user needs to choose one option by voice OR tap (e.g. pick a customer or product).",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        type: {
          type: "string",
          description: "Card layout: stat, list, or picker.",
          enum: ["stat", "list", "picker"],
        },
        title: {
          type: "string",
          description: "Short card title.",
        },
        subtitle: {
          type: "string",
          description: "Optional short subtitle.",
        },
        statsJson: {
          type: "string",
          description:
            'For type="stat": JSON array of [{"label":"Today Sales","value":"৳12,500","hint":"8 orders"}].',
        },
        itemsJson: {
          type: "string",
          description:
            'For type="list" or "picker": JSON array of [{"id":"1","title":"Rahim","subtitle":"017...","badge":"Pending","meta":"৳1,200"}].',
        },
      },
      required: ["type", "title"],
    },
    execute(args) {
      const type = (
        args.type === "list" || args.type === "picker" ? args.type : "stat"
      ) as AiUiCard["type"];
      const card: AiUiCard = {
        type,
        title: String(args.title ?? "Result"),
        subtitle: args.subtitle ? String(args.subtitle) : undefined,
        stats: parseJsonArray(args.statsJson),
        items: parseJsonArray(args.itemsJson),
      };
      return {
        ok: true,
        message: `Displayed ${type} card: ${card.title}`,
        action: { type: "show_card", card },
      };
    },
  },
  {
    name: "get_workspace_info",
    description: "Get the active organization name, currency, and role.",
    scope: "both",
    parameters: {
      type: "object",
      properties: {},
    },
    execute(_args, ctx) {
      return {
        ok: true,
        message: `Organization: ${ctx.orgName}, Currency: ${ctx.currency ?? "BDT"}.`,
        data: {
          orgId: ctx.orgId,
          orgName: ctx.orgName,
          currency: ctx.currency ?? "BDT",
          role: ctx.role,
        },
      };
    },
  },
  {
    name: "end_call",
    description:
      "End / hang up the current live voice call AFTER you finish speaking your full answer or goodbye. Always fetch any requested data and give the complete answer first, then call `end_call` last.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        reason: {
          type: "string",
          description: "Optional short reason for ending the call.",
        },
      },
    },
    execute(args) {
      return {
        ok: true,
        message: "Call ending.",
        action: {
          type: "end_call",
          reason: args.reason ? String(args.reason) : undefined,
        },
      };
    },
  },
  {
    name: "send_email",
    description:
      "Send an email immediately via the organization's connected Resend integration. Always asks user confirmation first.",
    scope: "workspace",
    requiresConfirmation: true,
    confirmationTitle: "Confirm: Send Email",
    parameters: {
      type: "object",
      properties: {
        to: {
          type: "string",
          description: "Recipient email address.",
        },
        subject: {
          type: "string",
          description: "Email subject line.",
        },
        body: {
          type: "string",
          description: "Email message body (plain text).",
        },
      },
      required: ["to", "subject", "body"],
    },
    async execute(args, ctx) {
      const to = String(args.to ?? "").trim();
      const subject = String(args.subject ?? "").trim();
      const body = String(args.body ?? "").trim();
      if (!to || !subject || !body) {
        return { ok: false, message: "to, subject, and body are required." };
      }

      try {
        const res = await fetch("/api/ai/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orgId: ctx.orgId, to, subject, text: body }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            message: data.error || "Failed to send email.",
          };
        }
        return {
          ok: true,
          message: `Email sent to ${to}.`,
          data: { to, subject },
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : "Failed to send email.",
        };
      }
    },
  },
  {
    name: "schedule_task",
    description:
      "Queue / schedule a future email, reminder, or deferred action in the AI task queue (`ai_tasks`). Use whenever the user says 'email me later', 'remind me at 5pm', 'আমাকে ওই সময় জানিয়ে দিও', or 'আগামীকাল মেইল পাঠিয়ে দিও'. Compute `runAt` as a full ISO timestamp using the Asia/Dhaka date context (+06:00).",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        type: {
          type: "string",
          description: "Task type: email, reminder, or action.",
          enum: ["email", "reminder", "action"],
        },
        title: {
          type: "string",
          description: "Short task title.",
        },
        runAt: {
          type: "string",
          description: "ISO 8601 timestamp when to run (e.g. 2026-12-24T17:00:00+06:00).",
        },
        payloadJson: {
          type: "string",
          description:
            'JSON payload. For email: {"to":"a@b.com","subject":"...","body":"..."}. For reminder: {"note":"..."}. For action: {"actionName":"...","args":{}}.',
        },
      },
      required: ["type", "title", "runAt"],
    },
    async execute(args, ctx) {
      const type =
        args.type === "email" || args.type === "action"
          ? args.type
          : "reminder";
      const title = String(args.title ?? "").trim();
      const runAt = String(args.runAt ?? "").trim();
      const payload = parseJsonObject(args.payloadJson ?? args.payload) ?? {};

      if (!title || !runAt) {
        return { ok: false, message: "title and runAt are required." };
      }

      try {
        const res = await fetch("/api/ai/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orgId: ctx.orgId,
            branchId: ctx.branchId,
            type,
            title,
            runAt,
            payload,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          task?: any;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            message: data.error || "Could not schedule task.",
          };
        }
        return {
          ok: true,
          message: `Scheduled ${type}: "${title}" at ${runAt}.`,
          data: data.task,
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : "Could not schedule task.",
        };
      }
    },
  },
  {
    name: "list_tasks",
    description:
      "List queued / scheduled AI tasks (emails, reminders, deferred actions) for the organization.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          description: "pending (default), done, failed, cancelled, or all.",
          enum: ["pending", "done", "failed", "cancelled", "all"],
        },
      },
    },
    async execute(args, ctx) {
      const status = String(args.status ?? "pending").trim();
      try {
        const res = await fetch(
          `/api/ai/tasks?orgId=${encodeURIComponent(String(ctx.orgId))}&status=${encodeURIComponent(status)}`,
        );
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          count?: number;
          tasks?: any[];
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, message: data.error || "Could not load tasks." };
        }
        return {
          ok: true,
          message: `Found ${data.count ?? 0} ${status} task(s).`,
          data: { count: data.count ?? 0, tasks: data.tasks ?? [] },
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : "Could not load tasks.",
        };
      }
    },
  },
  {
    name: "cancel_task",
    description: "Cancel a pending queued/scheduled AI task by ID.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        taskId: {
          type: "number",
          description: "Task ID to cancel.",
        },
      },
      required: ["taskId"],
    },
    async execute(args, ctx) {
      const taskId = Number(args.taskId ?? 0);
      if (!taskId) {
        return { ok: false, message: "taskId is required." };
      }
      try {
        const res = await fetch("/api/ai/tasks", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orgId: ctx.orgId, taskId, status: "cancelled" }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, message: data.error || "Could not cancel task." };
        }
        return {
          ok: true,
          message: `Cancelled task #${taskId}.`,
          data: { taskId, status: "cancelled" },
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : "Could not cancel task.",
        };
      }
    },
  },
  {
    name: "save_memory",
    description:
      "Save a short, persistent fact, business rule, preference, or goal to long-term memory so it is remembered across future sessions (even after chat history is pruned). Never store live daily counts like today's sales or stock quantities. Upserts by key.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        key: {
          type: "string",
          description:
            'Short snake_case key (e.g. "default_courier", "reply_style", "delivery_policy").',
        },
        content: {
          type: "string",
          description: "Short fact, rule, or preference (1-2 sentences max).",
        },
        scope: {
          type: "string",
          enum: ["org", "user"],
          description:
            'Use "org" for business-wide rules/facts, "user" for this user\'s personal preference.',
        },
        category: {
          type: "string",
          enum: ["preference", "rule", "fact", "goal"],
          description: "Type of memory (default: fact).",
        },
      },
      required: ["key", "content"],
    },
    async execute(args, ctx) {
      const key = String(args.key ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_.-]+/g, "_")
        .slice(0, 100);
      const content = String(args.content ?? "").trim().slice(0, 1000);
      if (!key || !content) {
        return { ok: false, message: "Memory key and content are required." };
      }
      const scope = args.scope === "user" && ctx.userId ? "user" : "org";
      const category = (
        ["preference", "rule", "fact", "goal"].includes(String(args.category))
          ? String(args.category)
          : "fact"
      ) as "preference" | "rule" | "fact" | "goal";

      const matchWhere: Record<string, any> = {
        agentId: "workspace",
        organization: ctx.orgId,
        scope,
        key,
      };
      if (scope === "user") {
        matchWhere.user = ctx.userId;
      }

      try {
        const existing = await AiMemoryModel.findOne({ where: matchWhere });
        if (existing?.id) {
          await AiMemoryModel.update({
            where: { id: existing.id },
            data: { content, category },
          });
        } else {
          await AiMemoryModel.create({
            data: {
              agentId: "workspace",
              organization: ctx.orgId,
              user: scope === "user" ? ctx.userId : null,
              scope,
              category,
              key,
              content,
            },
          });
        }
        return {
          ok: true,
          message: `Saved memory "${key}" (${scope}).`,
          data: { key, content, scope, category },
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : "Could not save memory.",
        };
      }
    },
  },
  {
    name: "forget_memory",
    description:
      "Remove a previously saved persistent memory by key when the user asks to forget or delete it.",
    scope: "workspace",
    parameters: {
      type: "object",
      properties: {
        key: {
          type: "string",
          description: "Exact memory key to delete.",
        },
        scope: {
          type: "string",
          enum: ["org", "user"],
          description: "Optional scope filter (org or user).",
        },
      },
      required: ["key"],
    },
    async execute(args, ctx) {
      const key = String(args.key ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_.-]+/g, "_")
        .slice(0, 100);
      if (!key) {
        return { ok: false, message: "Memory key is required." };
      }
      const where: Record<string, any> = {
        agentId: "workspace",
        organization: ctx.orgId,
        key,
      };
      if (args.scope === "user" && ctx.userId) {
        where.scope = "user";
        where.user = ctx.userId;
      } else if (args.scope === "org") {
        where.scope = "org";
      }

      try {
        const existing = await AiMemoryModel.findOne({ where });
        if (!existing?.id) {
          return { ok: false, message: `Memory "${key}" not found.` };
        }
        await AiMemoryModel.delete({ where: { id: existing.id } });
        return {
          ok: true,
          message: `Forgot memory "${key}".`,
          data: { key },
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : "Could not delete memory.",
        };
      }
    },
  },
];
