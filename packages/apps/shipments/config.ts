import { Truck } from "lucide-react";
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
  ai: {
    models: {
      ShipmentModel,
    },
    navigate: [
      { name: "shipments_overview", url: "/shipments", description: "Shipments overview" },
      { name: "shipments_list", url: "/shipments/list", description: "All courier dispatches and tracking" },
      { name: "shipments_reports", url: "/shipments/reports", description: "Shipment and COD reports" },
    ],
    actions: [
      { name: "create_shipment", description: "Open the New Shipment dispatch drawer.", drawer: "shipments:create" },
      { name: "view_shipment", description: "Open the Shipment tracking drawer.", drawer: "shipments:view" },
    ],
  },
};

export default config;
