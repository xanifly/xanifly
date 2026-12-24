export const XANSQL_AI_GUIDE = `
HOW TO QUERY DATA WITH XANSQL (NO RAW SQL):
1. Call get_schema (with optional model name) FIRST if you are unsure of column names, types, or enum values.
2. Call query with:
   - model: exact model name from the registered list
   - action: "find" | "count" | "sum" | "avg" | "min" | "max"
   - column: numeric column name (required for sum/avg/min/max)
   - query: JSON string matching EXACT Xansql FindArgs:
     {
       "where": { ... },
       "select": { "field": true },
       "order": { "id": "desc" },
       "limit": { "take": 20, "skip": 0 }
     }
3. Supported "where" operators:
   - Equality / null / list: { status: "pending" }, { is: null }, { not: "cancelled" }, { in: ["pending", "confirmed"] }, { notIn: ["cancelled"] }
   - Numbers / Dates: { lt, lte, gt, gte, between: [start, end] }
   - Strings: { contains: "shirt", mode: "insensitive" }, { startsWith: "ORD-" }, { endsWith: "01" }
   - Logic: { OR: [{ ... }, { ... }] }, { AND: [{ ... }] }, { NOT: { ... } }
   - Relations: nested objects, e.g. { where: { product: { name: { contains: "tea" } } } }
4. Use "order" (NOT "orderBy") and "limit": { "take": N, "skip": 0 }. Organization filter is auto-injected by the server.
5. Examples:
   - Pending orders count: { model: "orders", action: "count", query: '{"where":{"status":"pending"}}' }
   - Total sales: { model: "orders", action: "sum", column: "grandTotal", query: '{"where":{"status":{"notIn":["cancelled","returned"]}}}' }
   - Latest 5 orders: { model: "orders", action: "find", query: '{"select":{"id":true,"orderNumber":true,"customerName":true,"grandTotal":true,"status":true},"order":{"id":"desc"},"limit":{"take":5,"skip":0}}' }
   - Search customer: { model: "customers", action: "find", query: '{"where":{"OR":[{"name":{"contains":"rahim","mode":"insensitive"}},{"phone":{"contains":"017"}}]},"limit":{"take":10,"skip":0}}' }
`.trim();
