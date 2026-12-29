import crypto from "node:crypto";
import { z } from "zod";

import { getEnv } from "@/lib/env";
import type { PaymentStatus } from "@/modules/payments/payment.model";
import type {
  CreateProviderPaymentInput,
  CreateProviderPaymentResult,
  PaymentProvider,
  ProviderPaymentStatusResult,
  VerifyWebhookNotificationInput,
  VerifyWebhookNotificationResult,
} from "@/modules/payments/providers/payment-provider.interface";

const MOCK_EXPIRY_MINUTES = 30;
export const MOCK_WEBHOOK_SIGNATURE_HEADER = "x-mock-signature";

const MOCK_STATUS_MAP: Record<string, PaymentStatus> = {
  SIMULATED_PAID: "PAID",
  SIMULATED_FAILED: "FAILED",
  SIMULATED_CANCELLED: "CANCELLED",
  SIMULATED_EXPIRED: "EXPIRED",
  SIMULATED_REFUNDED: "REFUNDED",
};

const mockWebhookPayloadSchema = z.object({
  eventId: z.string().trim().min(1).max(120),
  providerReference: z.string().trim().min(1).max(120),
  status: z.enum([
    "SIMULATED_PAID",
    "SIMULATED_FAILED",
    "SIMULATED_CANCELLED",
    "SIMULATED_EXPIRED",
    "SIMULATED_REFUNDED",
  ]),
  amountCents: z.number().int().min(0).optional(),
  currency: z.literal("SGD").optional(),
  occurredAt: z.string().datetime().optional(),
});

function getHeaderCaseInsensitive(
  headers: Record<string, string | undefined>,
  targetName: string,
): string | undefined {
  const lowerTarget = targetName.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lowerTarget) {
      return value;
    }
  }
  return undefined;
}

function verifyHmacSignature(rawBody: string, signatureHex: string): boolean {
  const normalizedSig = signatureHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedSig)) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", getEnv().MOCK_WEBHOOK_SECRET)
    .update(rawBody, "utf8")
    .digest("hex");

  const providedBuf = Buffer.from(normalizedSig, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export class MockPaymentProvider implements PaymentProvider {
  readonly providerId = "mock";

  async createPaymentRequest(
    input: CreateProviderPaymentInput,
  ): Promise<CreateProviderPaymentResult> {
    const suffix = input.paymentId.slice(-6).toUpperCase();
    const providerReference = `MOCK-${input.orderReference}-${suffix}`;
    const expiresAt = new Date(Date.now() + MOCK_EXPIRY_MINUTES * 60 * 1000);

    return {
      provider: this.providerId,
      providerReference,
      providerStatus: "SIMULATED_PENDING",
      expiresAt,
      simulated: true,
      metadata: {
        simulated: true,
        orderReference: input.orderReference,
        paymentMethod: input.paymentMethod,
        note: "Simulated payment request only. No real payment or PayNow QR was created.",
      },
    };
  }

  async getPaymentStatus(
    providerReference: string,
  ): Promise<ProviderPaymentStatusResult> {
    return {
      provider: this.providerId,
      providerReference,
      providerStatus: "SIMULATED_PENDING",
      mappedStatus: "PENDING",
      simulated: true,
      metadata: {
        simulated: true,
        note: "Simulated status check only.",
      },
    };
  }

  async verifyWebhookNotification(
    input: VerifyWebhookNotificationInput,
  ): Promise<VerifyWebhookNotificationResult> {
    const signature = getHeaderCaseInsensitive(
      input.headers,
      MOCK_WEBHOOK_SIGNATURE_HEADER,
    );

    if (!signature || !verifyHmacSignature(input.rawBody, signature)) {
      return {
        verified: false,
        provider: this.providerId,
        reason: "Invalid or missing mock webhook signature.",
      };
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(input.rawBody);
    } catch {
      return {
        verified: false,
        provider: this.providerId,
        reason: "Invalid JSON webhook payload.",
      };
    }

    const parsed = mockWebhookPayloadSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        verified: false,
        provider: this.providerId,
        reason: "Invalid mock webhook payload structure.",
      };
    }

    const mappedStatus = MOCK_STATUS_MAP[parsed.data.status];
    const paidAt =
      mappedStatus === "PAID"
        ? parsed.data.occurredAt
          ? new Date(parsed.data.occurredAt)
          : new Date()
        : undefined;

    return {
      verified: true,
      provider: this.providerId,
      eventId: parsed.data.eventId,
      providerReference: parsed.data.providerReference,
      providerStatus: parsed.data.status,
      mappedStatus,
      amountCents: parsed.data.amountCents,
      currency: parsed.data.currency,
      paidAt,
      metadata: {
        simulated: true,
        eventId: parsed.data.eventId,
        providerStatus: parsed.data.status,
      },
    };
  }
}
