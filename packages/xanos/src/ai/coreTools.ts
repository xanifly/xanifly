import { orgBranchHref } from "@/lib/utils";
import { collectAppAiCatalog } from "./toolRegistry";
import type { AiToolDefinition, AiUiCard } from "./types";

function describeModelSchema(schema: Record<string, any>) {
  const fields: Record<string, any> = {};
  for (const [col, def] of Object.entries(schema ?? {})) {
    const d = def as any;
    const info: Record<string, any> = {
      type: d?.type ?? d?.fieldType ?? typeof d,
    };
    if (d?.nullable) info.nullable = true;
    if (Array.isArray(d?.values)) info.enum = d.values;
    if (Array.isArray(d?.enum)) info.enum = d.enum;
    if (d?.relation?.table) {
      info.relation = d.relation.table;
    } else if (typeof d?.to === "string") {
      info.relation = d.to;
    }
    fields[col] = info;
  }
  return fields;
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

      return {
        ok: true,
        message: `Schema for ${hit.canonicalName} (${hit.appId}).`,
        data: {
          model: hit.canonicalName,
          app: hit.appId,
          table: hit.model?.table,
          fields: describeModelSchema(hit.model?.schema ?? {}),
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
        settings_activity: "/settings/activity",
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
      const hit = actions.get(name);
      if (!hit) {
        return {
          ok: false,
          message: `Action "${name}" not found. Available: ${Array.from(actions.keys()).join(", ")}`,
        };
      }

      const item = hit.item;
      const parsedArgs = parseJsonObject(args.argsJson ?? args.args) ?? {};

      if (item.execute) {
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
      "End / hang up the current live voice call. Call this ONLY when the user says goodbye, asks to hang up, cut the call, or stop talking (e.g. 'কল কেটে দাও', 'বাই', 'আল্লাহ হাফেজ', 'এখন রাখি'). Say a very short goodbye first.",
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
];
