import { z } from "zod";

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const payNowConfigSchema = z.object({
  enabled: z.boolean().default(false),
  uen: optionalTrimmedString(32),
  mobileNumber: optionalTrimmedString(30),
  displayName: optionalTrimmedString(120),
});

export const upsertMerchantSchema = z.object({
  name: z.string().trim().min(1, "Merchant name is required").max(120),
  displayName: z.string().trim().min(1, "Display name is required").max(120),
  contactNumber: z
    .string()
    .trim()
    .min(6, "Contact number is required")
    .max(30),
  email: z
    .union([z.string().trim().email().max(160), z.literal("")])
    .optional()
    .transform((value) =>
      value && value.length > 0 ? value.toLowerCase() : undefined,
    ),
  currency: z.literal("SGD").default("SGD"),
  payNowConfig: payNowConfigSchema.default({
    enabled: false,
    uen: undefined,
    mobileNumber: undefined,
    displayName: undefined,
  }),
});

export type UpsertMerchantInput = z.infer<typeof upsertMerchantSchema>;

export interface MerchantProfileDto {
  id: string | null;
  configured: boolean;
  name: string;
  displayName: string;
  contactNumber: string;
  email?: string;
  currency: "SGD";
  payNowConfig: {
    enabled: boolean;
    uen?: string;
    mobileNumber?: string;
    displayName?: string;
  };
  createdAt: string | null;
  updatedAt: string | null;
}
