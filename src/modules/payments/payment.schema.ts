import { z } from "zod";

import { objectIdSchema, paginationQuerySchema } from "@/lib/validation/common";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
  type PaymentStatus,
} from "@/modules/payments/payment.model";

export const createPaymentSchema = z.object({
  paymentMethod: z.enum(PAYMENT_METHODS).default("PAYNOW"),
});

export const orderIdForPaymentParamSchema = z.object({
  orderId: objectIdSchema,
});

export const paymentIdParamSchema = z.object({
  paymentId: objectIdSchema,
});

export const listOrderPaymentsQuerySchema = paginationQuerySchema;

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ListOrderPaymentsQuery = z.infer<
  typeof listOrderPaymentsQuerySchema
>;

export interface PaymentDto {
  id: string;
  orderId: string;
  merchantId?: string;
  amountCents: number;
  currency: "SGD";
  status: PaymentStatus;
  provider: string;
  providerReference: string;
  providerStatus: string;
  paymentMethod: PaymentMethod;
  simulated: boolean;
  providerMetadata?: Record<string, unknown>;
  expiresAt?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}
