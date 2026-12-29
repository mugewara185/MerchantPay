import { z } from "zod";

import { objectIdSchema, paginationQuerySchema } from "@/lib/validation/common";

export const createCustomerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(120),
  mobileNumber: z
    .string()
    .trim()
    .min(6, "Mobile number is required")
    .max(30),
  email: z
    .union([z.string().trim().email().max(160), z.literal("")])
    .optional()
    .transform((value) =>
      value && value.length > 0 ? value.toLowerCase() : undefined,
    ),
});

export const listCustomersQuerySchema = paginationQuerySchema.extend({
  search: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export const customerIdParamSchema = z.object({
  id: objectIdSchema,
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type ListCustomersQuery = z.infer<typeof listCustomersQuerySchema>;

export interface CustomerDto {
  id: string;
  name: string;
  mobileNumber: string;
  email?: string;
  createdAt: string;
  updatedAt: string;
}
