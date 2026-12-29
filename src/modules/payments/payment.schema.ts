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

export const checkoutTokenParamSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{20,128}$/, "Invalid checkout link"),
});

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

export interface CreatedPaymentDto extends PaymentDto {
  paymentUrl: string;
}

export interface PublicCheckoutItemDto {
  itemName: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface PublicCheckoutDto {
  orderReference: string;
  merchantDisplayName: string;
  items: PublicCheckoutItemDto[];
  subtotalCents: number;
  totalAmountCents: number;
  currency: "SGD";
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  simulated: boolean;
  expiresAt?: string;
}
