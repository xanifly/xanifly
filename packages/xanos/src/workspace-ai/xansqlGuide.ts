export const XANSQL_AI_GUIDE = `
HOW TO QUERY ANY MODEL WITH XANSQL (100% NATIVE ORM — NO RAW SQL):

STEP 1 — ALWAYS READ SCHEMA FIRST:
- Never guess column names! Call \`get_schema\` with the exact model name before querying if you have not already read its schema in this turn.
- Omit \`model\` to list all available models and their columns.

STEP 2 — \`query\` TOOL PARAMETERS:
- \`model\`: exact model name from AVAILABLE MODELS (e.g. "orders", "products", "product_variants", "customers")
- \`action\`: "find" | "count" | "sum" | "avg" | "min" | "max"
- \`column\`: required numeric column name for "sum" | "avg" | "min" | "max"
- \`query\`: JSON string matching EXACT Xansql \`FindArgs\`:
  {
    "where": { ... },
    "select": { "col": true, "relation": { "col": true } },
    "distinct": true,              // or ["col"]
    "order": { "id": "desc" },     // IMPORTANT: "order", NOT "orderBy"
    "group": ["status"],           // optional array of scalar column names
    "limit": { "take": 20, "skip": 0 }  // IMPORTANT: object { take, skip }, NOT a plain number
  }
Note: Organization filter (\`organization = ctx.orgId\`) is ALWAYS auto-injected by the server.

STEP 3 — ALL SUPPORTED \`where\` OPERATORS:
1. Equality / Null / List:
   - Exact match: { "status": "pending" }
   - Null / Not null: { "email": { "is": null } } or { "email": { "not": null } }
   - Not equal: { "status": { "not": "cancelled" } }
   - In list: { "status": { "in": ["pending", "confirmed"] } }
   - Not in list: { "status": { "notIn": ["cancelled", "returned"] } }
2. Numbers & Dates:
   - Less than / or equal: { "grandTotal": { "lt": 500 } }, { "grandTotal": { "lte": 500 } }
   - Greater than / or equal: { "grandTotal": { "gt": 1000 } }, { "grandTotal": { "gte": 1000 } }
   - Range (inclusive): { "createdAt": { "between": ["2026-12-01T00:00:00+06:00", "2026-12-31T23:59:59+06:00"] } }
3. Strings:
   - Contains (case-insensitive): { "name": { "contains": "shirt", "mode": "insensitive" } }
   - Starts / Ends with: { "orderNumber": { "startsWith": "ORD-" } }, { "phone": { "endsWith": "89" } }
4. Logical Combinators:
   - OR: { "OR": [{ "status": "pending" }, { "status": "no_response" }] }
   - AND: { "AND": [{ "grandTotal": { "gte": 500 } }, { "status": { "not": "cancelled" } }] }
   - NOT: { "NOT": { "status": "cancelled" } }
   - Multiple conditions on one field (array): { "grandTotal": [{ "gte": 100 }, { "lte": 1000 }] }
5. Relations (Foreign Keys):
   - By foreign key ID: { "product": 12 }
   - Nested filter on related model: { "product": { "status": "active" } }
   - Nested select on related model: "select": { "id": true, "sku": true, "product": { "id": true, "name": true } }
   - Nested order: "order": { "product": { "name": "asc" } }

STEP 4 — COMPLETE EXAMPLES:
1. Count records with filter:
   { "model": "orders", "action": "count", "query": "{\\"where\\":{\\"status\\":\\"pending\\"}}" }
2. Sum a numeric column excluding cancelled/returned:
   { "model": "orders", "action": "sum", "column": "grandTotal", "query": "{\\"where\\":{\\"status\\":{\\"notIn\\":[\\"cancelled\\",\\"returned\\"]}}}" }
3. Latest 10 records with selected fields:
   { "model": "orders", "action": "find", "query": "{\\"select\\":{\\"id\\":true,\\"orderNumber\\":true,\\"customerName\\":true,\\"grandTotal\\":true,\\"status\\":true},\\"order\\":{\\"id\\":\\"desc\\"},\\"limit\\":{\\"take\\":10,\\"skip\\":0}}" }
4. Case-insensitive OR search across two fields:
   { "model": "customers", "action": "find", "query": "{\\"where\\":{\\"OR\\":[{\\"name\\":{\\"contains\\":\\"rahim\\",\\"mode\\":\\"insensitive\\"}},{\\"phone\\":{\\"contains\\":\\"017\\"}}]},\\"limit\\":{\\"take\\":10,\\"skip\\":0}}" }
5. Date range query (using Asia/Dhaka +06:00 timestamps):
   { "model": "orders", "action": "find", "query": "{\\"where\\":{\\"createdAt\\":{\\"between\\":[\\"2026-12-25T00:00:00+06:00\\",\\"2026-12-25T23:59:59+06:00\\"]}},\\"order\\":{\\"id\\":\\"desc\\"},\\"limit\\":{\\"take\\":20,\\"skip\\":0}}" }
6. Nested relation select + order:
   { "model": "product_variants", "action": "find", "query": "{\\"select\\":{\\"id\\":true,\\"title\\":true,\\"sku\\":true,\\"sellingPrice\\":true,\\"product\\":{\\"id\\":true,\\"name\\":true}},\\"where\\":{\\"status\\":\\"active\\"},\\"order\\":{\\"id\\":\\"desc\\"},\\"limit\\":{\\"take\\":10,\\"skip\\":0}}" }
7. Distinct values / Grouping:
   { "model": "orders", "action": "find", "query": "{\\"select\\":{\\"status\\":true},\\"distinct\\":[\\"status\\"],\\"limit\\":{\\"take\\":20,\\"skip\\":0}}" }

STEP 5 — UNIVERSAL WRITES WITH \`mutate\` (STRICT SAFETY — NO DELETE):
- ALWAYS call \`get_schema(model)\` first and check \`requiredFields\`, \`enum\` values, and \`relation\` targets.
- \`mutate\` ALWAYS shows ONE Confirm Card before writing to the database.
- On \`update\`, ALWAYS target exact record(s) by \`id\` or unique \`*Number\` (server blocks updates affecting > 5 rows).
- Never pass \`id\`, \`organization\`, \`createdAt\`, \`updatedAt\`, or \`createdBy\` — they are auto-managed by the server.
- Missing required \`*Number\` fields (e.g. \`shipmentNumber\`, \`orderNumber\`, \`invoiceNumber\`) are auto-generated on \`create\`.
- Always pass exact \`relation\` foreign key IDs (e.g. never put a \`product_variants\` ID into \`product\`).
- Examples:
  - Confirm order: { "model": "orders", "action": "update", "where": "{\\"orderNumber\\":\\"ORD-261225-1234\\"}", "data": "{\\"status\\":\\"confirmed\\"}" }
  - Mark order paid: { "model": "orders", "action": "update", "where": "{\\"id\\":12}", "data": "{\\"paymentStatus\\":\\"paid\\",\\"dueAmount\\":0}" }
  - Add customer: { "model": "customers", "action": "create", "data": "{\\"name\\":\\"Rahim\\",\\"phone\\":\\"01711000000\\"}" }
  - Create parent + child (e.g. Order + Order Items in ONE Confirm Card):
    { "model": "orders", "action": "create", "data": "{\\"customerName\\":\\"Rahim\\",\\"subtotal\\":1000,\\"grandTotal\\":1000,\\"dueAmount\\":1000,\\"itemsCount\\":1,\\"status\\":\\"pending\\"}", "children": "[{\\"model\\":\\"order_items\\",\\"foreignKey\\":\\"order\\",\\"rows\\":[{\\"productName\\":\\"Shirt\\",\\"quantity\\":2,\\"unitPrice\\":500,\\"lineTotal\\":1000}]}]" }
`.trim();
