import { z } from "zod";

import { objectIdSchema, paginationQuerySchema } from "@/lib/validation/common";
import { ORDER_STATUSES, type OrderStatus } from "@/modules/orders/order.model";

export const orderItemInputSchema = z.object({
  itemName: z.string().trim().min(1, "Item name is required").max(160),
  quantity: z.number().int().min(1, "Quantity must be at least 1").max(1000),
  unitPriceCents: z
    .number()
    .int("Unit price must be an integer in cents")
    .min(0, "Unit price cannot be negative")
    .max(100_000_000),
});

export const createOrderSchema = z.object({
  customerId: objectIdSchema,
  items: z
    .array(orderItemInputSchema)
    .min(1, "At least one order item is required")
    .max(100),
  status: z.enum(["DRAFT", "CONFIRMED"]).default("DRAFT"),
  notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export const updateOrderSchema = z
  .object({
    status: z.enum(ORDER_STATUSES).optional(),
    notes: z
      .union([z.string().trim().max(500), z.null()])
      .optional()
      .transform((value) => {
        if (value === undefined) return undefined;
        if (value === null || value.length === 0) return null;
        return value;
      }),
    items: z
      .array(orderItemInputSchema)
      .min(1, "At least one order item is required")
      .max(100)
      .optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.notes !== undefined ||
      data.items !== undefined,
    {
      message: "At least one field (status, notes, or items) must be provided",
    },
  );

export const listOrdersQuerySchema = paginationQuerySchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  customerId: objectIdSchema.optional(),
});

export const orderIdParamSchema = z.object({
  id: objectIdSchema,
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;

export interface OrderCustomerSummaryDto {
  id: string;
  name: string;
  mobileNumber: string;
  email?: string;
}

export interface OrderItemDto {
  itemName: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface OrderDto {
  id: string;
  orderReference: string;
  customerId: string;
  customer: OrderCustomerSummaryDto | null;
  items: OrderItemDto[];
  subtotalCents: number;
  totalAmountCents: number;
  currency: "SGD";
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummaryDto {
  totalOrders: number;
  activeOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  recentOrders: OrderDto[];
}
