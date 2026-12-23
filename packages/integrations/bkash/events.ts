import { createEventBus } from "xanos/server";

export type BkashPaymentStatus =
  | "completed"
  | "failed"
  | "cancelled"
  | "pending"
  | "unknown";

export interface BkashPaymentEvent {
  orgId: number | null;
  source: "ipn" | "callback";
  paymentID: string;
  trxID: string | null;
  merchantInvoiceNumber: string | null;
  amount: number | null;
  currency: string;
  status: BkashPaymentStatus;
  verified: boolean;
  raw: Record<string, any>;
}

export interface BkashEvents {
  payment: BkashPaymentEvent;
}

/**
 * One-way typed event bus for bKash server-to-server IPN & callbacks.
 *
 * Apps subscribe like:
 *   import { Bkash } from "@xanos/bkash/events";
 *   Bkash.on("payment", async (event) => { ... });
 */
export const Bkash = createEventBus<BkashEvents>("bkash");
