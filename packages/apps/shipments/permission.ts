import { Permission } from "xanos/permissions";

export const shipmentsPermission = new Permission({
  app: "shipments",
  audience: "organization",
  permissions: [
    {
      key: "view",
      label: "View shipments",
      description: "Browse parcels, courier assignments, and tracking status.",
    },
    {
      key: "create",
      label: "Create shipments",
      description: "Create new parcel dispatches linked to sales orders.",
    },
    {
      key: "manage",
      label: "Manage delivery status",
      description:
        "Pack, dispatch, update courier tracking, and mark parcels delivered or returned.",
    },
    {
      key: "delete",
      label: "Delete shipments",
      description: "Permanently delete shipment records.",
    },
  ] as const,
});
