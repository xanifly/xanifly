import { createEventBus } from "xanos/server";

export type PathaoShipmentStatus =
  | "pending"
  | "in_transit"
  | "delivered"
  | "partial_delivered"
  | "cancelled"
  | "returned"
  | "hold"
  | "unknown";

export interface PathaoWebhookEvent {
  orgId: number | null;
  event: string;
  consignmentId: string | null;
  merchantOrderId: string | null;
  status: PathaoShipmentStatus;
  rawStatus: string;
  collectedAmount: number | null;
  deliveryFee: number | null;
  reason: string | null;
  raw: Record<string, any>;
}

export interface PathaoEvents {
  status: PathaoWebhookEvent;
}

export const Pathao = createEventBus<PathaoEvents>("pathao");
