import { createEventBus } from "xanos/server";

export type AamarpayPaymentStatus =
  | "successful"
  | "failed"
  | "cancelled"
  | "pending"
  | "unknown";

export interface AamarpayPaymentEvent {
  orgId: number | null;
  merTxnid: string;
  pgTxnid: string | null;
  amount: number | null;
  currency: string;
  status: AamarpayPaymentStatus;
  verified: boolean;
  raw: Record<string, any>;
}

export interface AamarpayEvents {
  payment: AamarpayPaymentEvent;
}

export const Aamarpay = createEventBus<AamarpayEvents>("aamarpay");
