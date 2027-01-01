import { BarChart3, Plus, Truck } from "lucide-react";
import type { AppConfig } from "xanos";
import { ShipmentsDocs } from "./docs";
import { shipmentDrawers } from "./drawers";
import { shipmentsPermission } from "./permission";
import { shipmentWidgets } from "./widgets";
import { ShipmentModel } from "./db";

const config: AppConfig = {
  type: "app",
  id: "shipments",
  name: "Shipments",
  description:
    "Manage courier dispatches, parcel tracking, COD collection, and delivery statuses.",
  icon: Truck,
  color: "#8b5cf6",
  category: "sales",
  audience: "organization",
  businessTypes: [
    "retail_ecommerce",
    "fashion_lifestyle",
    "electronics_tech",
    "home_living",
    "wholesale_distribution",
    "food_beverage",
    "manufacturing_production",
    "transportation_logistics",
  ],
  order: 42,
  appdocs: ShipmentsDocs,
  onUninstall: {
    message:
      "Uninstalling Shipments will permanently delete all shipment dispatches and tracking records.",
    callback() {},
  },
  permissions: shipmentsPermission,
  widgets: shipmentWidgets,
  drawers: shipmentDrawers,
  contextMenu: [
    {
      label: "New Shipment",
      icon: Plus,
      drawer: "shipments:create",
      permission: "create",
    },
    {
      label: "Shipment Reports",
      icon: BarChart3,
      href: "/reports",
      permission: "view",
    },
  ],
  ai: {
    models: {
      ShipmentModel,
    },
    navigate: [
      { name: "shipments_overview", url: "/shipments", description: "Shipments overview" },
      { name: "shipments_list", url: "/shipments/list", description: "All courier dispatches and tracking" },
      { name: "shipments_reports", url: "/shipments/reports", description: "Shipment and COD reports" },
      { name: "shipments_settings", url: "/shipments/settings", description: "Shipment settings, default courier, fees, and alerts" },
    ],
    actions: [
      { name: "create_shipment", description: "Open the New Shipment dispatch drawer.", drawer: "shipments:create" },
      { name: "view_shipment", description: "Open the Shipment tracking drawer.", drawer: "shipments:view" },
    ],
    system: [
      {
        title: "Parcel Tracking",
        scope: "customer",
        prompt: `
- When a customer asks to track a parcel, shipment, or delivery, call \`shipments.track_order\` with their \`ORD-\` number, \`SHP-\` number, or tracking code.
- Report the exact status, courier name, and COD amount returned by the tool. If nothing is found, ask politely for the correct order or tracking number.
        `.trim(),
      },
      {
        title: "Shipment Operations",
        scope: "workspace",
        prompt: `
- Only call \`cancel_shipment\` when the user explicitly mentions "shipment" or "courier" (never when they only say "order").
- Use \`create_shipment\` to create a shipment linked to an order (auto-fills recipient, phone, and COD) — do not open the drawer unless explicitly asked.
        `.trim(),
      },
    ],
    tools: [
      {
        name: "shipments.track_order",
        description:
          "Track a parcel/shipment status by order number (ORD-...), shipment number (SHP-...), or courier tracking code.",
        scope: "both",
        parameters: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Order number, shipment number, or tracking code.",
            },
          },
          required: ["query"],
        },
        async execute(args, ctx) {
          const q = String(args.query ?? "").trim();
          if (!q) return { ok: false, message: "Tracking or order number is required." };
          const row: any = await ShipmentModel.findOne({
            where: {
              organization: ctx.orgId,
              OR: [
                { shipmentNumber: { contains: q, mode: "insensitive" } },
                { orderNumber: { contains: q, mode: "insensitive" } },
                { trackingCode: { contains: q, mode: "insensitive" } },
              ],
            },
            order: { id: "desc" },
          });
          if (!row) {
            return { ok: false, message: `No shipment found matching "${q}".` };
          }
          return {
            ok: true,
            message: `Shipment ${row.shipmentNumber} is currently ${row.status}.`,
            data: {
              shipmentNumber: row.shipmentNumber,
              orderNumber: row.orderNumber,
              status: row.status,
              courierName: row.courierName,
              trackingCode: row.trackingCode,
              codAmount: Number(row.codAmount ?? 0),
              shippedAt: row.shippedAt,
              deliveredAt: row.deliveredAt,
            },
          };
        },
      },
    ],
  },
};

export default config;
