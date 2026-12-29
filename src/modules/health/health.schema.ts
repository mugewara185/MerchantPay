import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.literal("merchantpay"),
  timestamp: z.string().datetime(),
  checks: z.object({
    database: z.enum(["connected", "disconnected"]),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
