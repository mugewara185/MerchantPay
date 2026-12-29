import { z } from "zod";

const DEV_DEFAULT_MOCK_WEBHOOK_SECRET = "merchantpay-mock-webhook-secret-dev";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    MONGODB_URI: z
      .string()
      .min(1)
      .default("mongodb://127.0.0.1:27017/merchantpay"),
    APP_BASE_URL: z.string().url().default("http://localhost:3000"),
    PAYMENT_PROVIDER: z.enum(["mock", "hitpay"]).default("mock"),
    MOCK_WEBHOOK_SECRET: z.string().optional(),
    HITPAY_API_KEY: z.string().trim().optional(),
    HITPAY_WEBHOOK_SALT: z.string().trim().optional(),
    HITPAY_BASE_URL: z
      .string()
      .url()
      .default("https://api.sandbox.hit-pay.com/v1"),
  })
  .superRefine((data, ctx) => {
    const rawSecret = data.MOCK_WEBHOOK_SECRET?.trim();

    if (data.NODE_ENV === "production") {
      if (
        !rawSecret ||
        rawSecret.length < 32 ||
        rawSecret === DEV_DEFAULT_MOCK_WEBHOOK_SECRET
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["MOCK_WEBHOOK_SECRET"],
          message:
            "MOCK_WEBHOOK_SECRET must be explicitly configured (at least 32 characters, not the development default) in production",
        });
      }
    } else if (rawSecret !== undefined && rawSecret.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MOCK_WEBHOOK_SECRET"],
        message: "MOCK_WEBHOOK_SECRET must be at least 8 characters",
      });
    }

    if (data.PAYMENT_PROVIDER === "hitpay") {
      if (!data.HITPAY_API_KEY || data.HITPAY_API_KEY.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["HITPAY_API_KEY"],
          message: "HITPAY_API_KEY is required when PAYMENT_PROVIDER=hitpay",
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    MOCK_WEBHOOK_SECRET:
      data.MOCK_WEBHOOK_SECRET?.trim() || DEV_DEFAULT_MOCK_WEBHOOK_SECRET,
  }));

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | undefined;

export function getEnv(): Env {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    MONGODB_URI: process.env.MONGODB_URI,
    APP_BASE_URL: process.env.APP_BASE_URL,
    PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER,
    MOCK_WEBHOOK_SECRET: process.env.MOCK_WEBHOOK_SECRET,
    HITPAY_API_KEY: process.env.HITPAY_API_KEY,
    HITPAY_WEBHOOK_SALT: process.env.HITPAY_WEBHOOK_SALT,
    HITPAY_BASE_URL: process.env.HITPAY_BASE_URL,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
