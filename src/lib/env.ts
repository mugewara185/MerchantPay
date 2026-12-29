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
    PAYMENT_PROVIDER: z.enum(["mock"]).default("mock"),
    MOCK_WEBHOOK_SECRET: z.string().optional(),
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
      return;
    }

    if (rawSecret !== undefined && rawSecret.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MOCK_WEBHOOK_SECRET"],
        message: "MOCK_WEBHOOK_SECRET must be at least 8 characters",
      });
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
