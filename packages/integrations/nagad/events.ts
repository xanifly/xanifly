import { createEventBus } from "xanos/server";

export type NagadPaymentStatus =
  | "success"
  | "failed"
  | "cancelled"
  | "pending"
  | "unknown";

export interface NagadPaymentEvent {
  orgId: number | null;
  paymentRefId: string;
  orderId: string | null;
  issuerPaymentRefNo: string | null;
  amount: number | null;
  currency: string;
  status: NagadPaymentStatus;
  verified: boolean;
  raw: Record<string, any>;
}

export interface NagadEvents {
  payment: NagadPaymentEvent;
}

export const Nagad = createEventBus<NagadEvents>("nagad");
