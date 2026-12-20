import { Truck } from "lucide-react";
import type { AppConfig } from "xanos";
import { ShipmentsDocs } from "./docs";
import { shipmentDrawers } from "./drawers";
import { shipmentsPermission } from "./permission";
import { shipmentWidgets } from "./widgets";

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
};

export default config;
