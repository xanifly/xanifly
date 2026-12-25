import { Users } from "lucide-react";
import type { AppConfig } from "xanos";
import { CustomersDocs } from "./docs";
import { customerDrawers } from "./drawers";
import { customersPermission } from "./permission";
import { customerWidgets } from "./widgets";
import { CustomerLedgerModel, CustomerModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "customers",
  name: "Customers",
  description: "Customer profiles, loyalty balances, and purchase history.",
  icon: Users,
  color: "#06b6d4",
  category: "crm",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "health_beauty",
    "travel_hospitality",
    "professional_services",
    "education_training",
    "construction_real_estate",
    "transportation_logistics",
    "agriculture_farming",
    "other",
  ],
  order: 50,
  appdocs: CustomersDocs,
  onUninstall: {
    message:
      "Uninstalling Customers will permanently delete customer profiles, contact notes, and loyalty balances.",
    callback() {},
  },
  permissions: customersPermission,
  widgets: customerWidgets,
  drawers: customerDrawers,
  ai: {
    models: {
      CustomerModel,
      CustomerLedgerModel,
    },
    navigate: [
      { name: "customers_overview", url: "/customers", description: "Customers overview dashboard" },
      { name: "customers_list", url: "/customers/list", description: "All customers directory" },
      { name: "customers_ledger", url: "/customers/ledger", description: "Customer dues and ledger balances" },
      { name: "customers_reports", url: "/customers/reports", description: "Customer analytics and reports" },
    ],
    actions: [
      {
        name: "create_customer",
        description: "Open the Add Customer drawer to create a new customer profile.",
        drawer: "customers:create",
        parameters: {
          type: "object",
          properties: {
            name: { type: "string", description: "Customer full name" },
            phone: { type: "string", description: "Phone number" },
            email: { type: "string", description: "Optional email address" },
          },
        },
      },
      {
        name: "view_customer",
        description: "Open customer details drawer.",
        drawer: "customers:view",
      },
      {
        name: "edit_customer",
        description: "Open edit customer drawer.",
        drawer: "customers:edit",
      },
      {
        name: "adjust_customer_balance",
        description: "Open customer balance / payment ledger drawer.",
        drawer: "customers:balance",
      },
      {
        name: "customer_overview",
        description: "Open customer quick overview drawer.",
        drawer: "customers:overview",
      },
    ],
    system: [
      {
        title: "Customer Records & Dues",
        scope: "workspace",
        prompt: `
- Use \`customers.due_summary\` for customer due/balance questions instead of guessing totals.
- Use \`customers.create\` (shows Confirm Card first) when adding a new customer, and avoid creating duplicates with an existing phone number.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "customers.create",
        description:
          "Create a new customer profile directly in the database (shows Confirm Card first).",
        scope: "workspace",
        requiresConfirmation: true,
        confirmationTitle: "Create Customer",
        buildConfirmationPreview(args) {
          const name = String(args.name ?? "").trim();
          if (!name) return { title: "Create Customer", error: "Customer name is required." };
          const fields = [{ label: "Name", after: name }];
          if (args.phone) fields.push({ label: "Phone", after: String(args.phone) });
          if (args.email) fields.push({ label: "Email", after: String(args.email) });
          if (args.address) fields.push({ label: "Address", after: String(args.address) });
          return {
            title: "Create Customer",
            recordLabel: name,
            fields,
            confirmLabel: "Create Customer",
          };
        },
        parameters: {
          type: "object",
          properties: {
            name: { type: "string", description: "Customer full name." },
            phone: { type: "string", description: "Phone number." },
            email: { type: "string", description: "Optional email address." },
            address: { type: "string", description: "Optional street address." },
            city: { type: "string", description: "Optional city." },
          },
          required: ["name"],
        },
        async execute(args, ctx) {
          const name = String(args.name ?? "").trim();
          if (!name) return { ok: false, message: "Customer name is required." };
          const created: any = await CustomerModel.create({
            data: {
              organization: ctx.orgId,
              branch: ctx.branchId,
              name,
              phone: String(args.phone ?? "").trim() || null,
              email: String(args.email ?? "").trim() || null,
              address: String(args.address ?? "").trim() || null,
              city: String(args.city ?? "").trim() || null,
              status: "active",
              createdBy: ctx.userId ?? null,
            },
          });
          const row = Array.isArray(created) ? created[0] : created;
          return {
            ok: true,
            message: `Customer "${name}" created.`,
            data: { id: row?.id, name, phone: row?.phone },
          };
        },
      },
      {
        name: "customers.due_summary",
        description:
          "Get total customer due balance and top customers who owe money.",
        scope: "workspace",
        parameters: { type: "object", properties: {} },
        async execute(_args, ctx) {
          const [totalDue, countDue, topRows] = await Promise.all([
            CustomerModel.sum("dueBalance", {
              organization: ctx.orgId,
              dueBalance: { gt: 0 },
            }),
            CustomerModel.count({
              organization: ctx.orgId,
              dueBalance: { gt: 0 },
            }),
            CustomerModel.find({
              where: { organization: ctx.orgId, dueBalance: { gt: 0 } },
              select: { name: true, phone: true, dueBalance: true },
              order: { dueBalance: "desc" },
              limit: { take: 5, skip: 0 },
            }),
          ]);
          const data = {
            customersWithDue: Number(countDue ?? 0),
            totalDue: Number(totalDue ?? 0),
            top: Array.isArray(topRows) ? topRows : [],
          };
          return {
            ok: true,
            message: `${data.customersWithDue} customer(s) owe a total of ${data.totalDue}.`,
            data,
          };
        },
      },
    ],
  },
};

export default config;
