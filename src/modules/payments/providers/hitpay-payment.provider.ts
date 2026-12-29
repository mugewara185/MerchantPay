import crypto from "node:crypto";
import { z } from "zod";

import { AppError } from "@/lib/api/errors";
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

const HITPAY_SIGNATURE_HEADER = "hitpay-signature";
const HITPAY_EVENT_OBJECT_HEADER = "hitpay-event-object";
const HITPAY_EVENT_TYPE_HEADER = "hitpay-event-type";
const HITPAY_TIMEOUT_MS = 15_000;

const hitPayCreateResponseSchema = z.object({
  id: z.string().trim().min(1),
  url: z.string().url(),
  status: z.string().trim().min(1),
  reference_number: z.string().trim().nullable().optional(),
  expiry_date: z.string().trim().nullable().optional(),
});

const hitPayNestedPaymentSchema = z.object({
  id: z.string().trim().min(1),
  status: z.string().trim().min(1),
  amount: z.union([z.string(), z.number()]).optional(),
  currency: z.string().trim().optional(),
  payment_type: z.string().trim().optional(),
  updated_at: z.string().trim().optional(),
  created_at: z.string().trim().optional(),
});

const hitPayWebhookPayloadSchema = z.object({
  id: z.string().trim().min(1),
  status: z.string().trim().min(1),
  amount: z.union([z.string(), z.number()]),
  currency: z.string().trim().min(1),
  reference_number: z.string().trim().nullable().optional(),
  updated_at: z.string().trim().nullable().optional(),
  payments: z.array(hitPayNestedPaymentSchema).optional(),
});

function formatCentsToDecimal(cents: number): string {
  const whole = Math.floor(cents / 100);
  const frac = String(cents % 100).padStart(2, "0");
  return `${whole}.${frac}`;
}

function parseDecimalToCents(raw: string | number): number | null {
  const text = String(raw).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    return null;
  }
  const [whole, frac = ""] = text.split(".");
  const cents =
    Number.parseInt(whole, 10) * 100 +
    Number.parseInt(frac.padEnd(2, "0"), 10);
  return Number.isSafeInteger(cents) ? cents : null;
}

function parseOptionalDate(raw: string | null | undefined): Date | undefined {
  if (!raw) {
    return undefined;
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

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

function verifyHitPaySignature(
  rawBody: string,
  signatureHex: string,
  webhookSalt: string,
): boolean {
  const normalizedSig = signatureHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedSig)) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha256", webhookSalt)
    .update(rawBody, "utf8")
    .digest("hex");

  const providedBuf = Buffer.from(normalizedSig, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

function mapHitPayRequestStatus(status: string): PaymentStatus {
  const normalized = status.trim().toLowerCase();
  if (normalized === "completed") return "PAID";
  if (normalized === "failed") return "FAILED";
  if (normalized === "expired") return "EXPIRED";
  if (normalized === "cancelled") return "CANCELLED";
  return "PENDING";
}

export class HitPayPaymentProvider implements PaymentProvider {
  readonly providerId = "hitpay";

  private getRequiredApiKey(): string {
    const apiKey = getEnv().HITPAY_API_KEY;
    if (!apiKey) {
      throw new AppError(
        500,
        "HITPAY_NOT_CONFIGURED",
        "HITPAY_API_KEY is not configured on the server",
      );
    }
    return apiKey;
  }

  private getBaseUrl(): string {
    return getEnv().HITPAY_BASE_URL.replace(/\/+$/, "");
  }

  async createPaymentRequest(
    input: CreateProviderPaymentInput,
  ): Promise<CreateProviderPaymentResult> {
    const apiKey = this.getRequiredApiKey();
    const baseUrl = this.getBaseUrl();
    const redirectUrl = `${getEnv().APP_BASE_URL.replace(/\/+$/, "")}/`;

    const body = new URLSearchParams();
    body.set("amount", formatCentsToDecimal(input.amountCents));
    body.set("currency", input.currency);
    body.append("payment_methods[]", "paynow_online");
    body.set("reference_number", input.orderReference);
    body.set("purpose", input.purpose ?? `MerchantPay Order ${input.orderReference}`);
    body.set("allow_repeated_payments", "false");
    body.set("redirect_url", redirectUrl);

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/payment-requests`, {
        method: "POST",
        headers: {
          "X-BUSINESS-API-KEY": apiKey,
          "Content-Type": "application/x-www-form-urlencoded",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: body.toString(),
        signal: AbortSignal.timeout(HITPAY_TIMEOUT_MS),
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error && error.name === "TimeoutError";
      throw new AppError(
        isTimeout ? 504 : 502,
        isTimeout ? "HITPAY_TIMEOUT" : "HITPAY_REQUEST_FAILED",
        isTimeout
          ? "HitPay payment request timed out"
          : "Failed to reach HitPay API",
      );
    }

    const rawText = await response.text();
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      throw new AppError(
        502,
        "HITPAY_INVALID_RESPONSE",
        `HitPay returned a non-JSON response (HTTP ${response.status})`,
      );
    }

    if (!response.ok) {
      const errorMessage =
        typeof parsedJson === "object" &&
          parsedJson !== null &&
          "message" in parsedJson &&
          typeof (parsedJson as { message?: unknown }).message === "string"
          ? (parsedJson as { message: string }).message
          : `HitPay API returned HTTP ${response.status}`;

      throw new AppError(502, "HITPAY_API_ERROR", errorMessage);
    }

    const parsed = hitPayCreateResponseSchema.safeParse(parsedJson);
    if (!parsed.success) {
      throw new AppError(
        502,
        "HITPAY_INVALID_RESPONSE",
        "HitPay response did not match expected payment request structure",
      );
    }

    return {
      provider: this.providerId,
      providerReference: parsed.data.id,
      providerStatus: parsed.data.status,
      checkoutUrl: parsed.data.url,
      expiresAt: parseOptionalDate(parsed.data.expiry_date),
      simulated: false,
      metadata: {
        hitpayRequestId: parsed.data.id,
        referenceNumber:
          parsed.data.reference_number ?? input.orderReference,
        paymentMethods: ["paynow_online"],
      },
    };
  }

  async getPaymentStatus(
    providerReference: string,
  ): Promise<ProviderPaymentStatusResult> {
    const apiKey = this.getRequiredApiKey();
    const baseUrl = this.getBaseUrl();

    let response: Response;
    try {
      response = await fetch(
        `${baseUrl}/payment-requests/${encodeURIComponent(providerReference)}`,
        {
          method: "GET",
          headers: {
            "X-BUSINESS-API-KEY": apiKey,
            "X-Requested-With": "XMLHttpRequest",
          },
          signal: AbortSignal.timeout(HITPAY_TIMEOUT_MS),
        },
      );
    } catch {
      throw new AppError(502, "HITPAY_REQUEST_FAILED", "Failed to query HitPay status");
    }

    if (!response.ok) {
      throw new AppError(
        502,
        "HITPAY_API_ERROR",
        `HitPay status check failed with HTTP ${response.status}`,
      );
    }

    const rawJson = (await response.json()) as unknown;
    const parsed = hitPayCreateResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new AppError(
        502,
        "HITPAY_INVALID_RESPONSE",
        "Invalid HitPay payment status response",
      );
    }

    return {
      provider: this.providerId,
      providerReference: parsed.data.id,
      providerStatus: parsed.data.status,
      mappedStatus: mapHitPayRequestStatus(parsed.data.status),
      simulated: false,
      metadata: {
        hitpayRequestId: parsed.data.id,
      },
    };
  }

  async verifyWebhookNotification(
    input: VerifyWebhookNotificationInput,
  ): Promise<VerifyWebhookNotificationResult> {
    const webhookSalt = getEnv().HITPAY_WEBHOOK_SALT;
    if (!webhookSalt) {
      return {
        verified: false,
        provider: this.providerId,
        reason: "HITPAY_WEBHOOK_SALT is not configured on the server.",
      };
    }

    const signature = getHeaderCaseInsensitive(
      input.headers,
      HITPAY_SIGNATURE_HEADER,
    );

    if (
      !signature ||
      !verifyHitPaySignature(input.rawBody, signature, webhookSalt)
    ) {
      return {
        verified: false,
        provider: this.providerId,
        reason: "Invalid or missing Hitpay-Signature header.",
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

    const eventObject = getHeaderCaseInsensitive(
      input.headers,
      HITPAY_EVENT_OBJECT_HEADER,
    )
      ?.trim()
      .toLowerCase();
    const eventType = getHeaderCaseInsensitive(
      input.headers,
      HITPAY_EVENT_TYPE_HEADER,
    )
      ?.trim()
      .toLowerCase();

    if (
      eventObject !== "payment_request" ||
      (eventType !== "completed" && eventType !== "failed")
    ) {
      return {
        verified: false,
        provider: this.providerId,
        reason:
          "Unsupported or missing Hitpay-Event-Object / Hitpay-Event-Type headers.",
      };
    }

    const parsed = hitPayWebhookPayloadSchema.safeParse(rawJson);
    if (!parsed.success) {
      return {
        verified: false,
        provider: this.providerId,
        reason: "HitPay webhook payload failed schema validation.",
      };
    }

    const normalizedStatus = parsed.data.status.trim().toLowerCase();
    if (normalizedStatus !== eventType) {
      return {
        verified: false,
        provider: this.providerId,
        reason: `HitPay payload status (${parsed.data.status}) does not match Hitpay-Event-Type (${eventType}).`,
      };
    }

    const referenceNumber = parsed.data.reference_number?.trim();
    if (!referenceNumber) {
      return {
        verified: false,
        provider: this.providerId,
        reason: "HitPay webhook payload is missing reference_number.",
      };
    }

    const amountCents = parseDecimalToCents(parsed.data.amount);
    if (amountCents === null) {
      return {
        verified: false,
        provider: this.providerId,
        reason: "Invalid HitPay webhook amount format.",
      };
    }

    const normalizedCurrency = parsed.data.currency.trim().toUpperCase();
    const nestedPayments = parsed.data.payments ?? [];

    if (normalizedStatus === "completed") {
      const succeededPayment = nestedPayments.find(
        (p) => p.status.trim().toLowerCase() === "succeeded",
      );

      if (!succeededPayment) {
        return {
          verified: false,
          provider: this.providerId,
          reason:
            "HitPay completed webhook did not include a nested payment with status 'succeeded'.",
        };
      }

      const paidAt =
        parseOptionalDate(succeededPayment.updated_at) ??
        parseOptionalDate(parsed.data.updated_at) ??
        new Date();

      return {
        verified: true,
        provider: this.providerId,
        eventId: `payment_request.completed:${parsed.data.id}:${referenceNumber}`,
        providerReference: parsed.data.id,
        providerStatus: parsed.data.status,
        mappedStatus: "PAID",
        amountCents,
        currency: normalizedCurrency,
        orderReference: referenceNumber,
        paidAt,
        metadata: {
          hitpayRequestId: parsed.data.id,
          hitpayPaymentId: succeededPayment.id,
          paymentType: succeededPayment.payment_type,
          referenceNumber,
        },
      };
    }

    const failedPayment = nestedPayments[0];
    const updatedSuffix = parsed.data.updated_at?.trim()
      ? `:${parsed.data.updated_at.trim()}`
      : "";
    return {
      verified: true,
      provider: this.providerId,
      eventId: `payment_request.failed:${parsed.data.id}:${referenceNumber}${updatedSuffix}`,
      providerReference: parsed.data.id,
      providerStatus: parsed.data.status,
      mappedStatus: "FAILED",
      amountCents,
      currency: normalizedCurrency,
      orderReference: referenceNumber,
      metadata: {
        hitpayRequestId: parsed.data.id,
        ...(failedPayment ? { hitpayPaymentId: failedPayment.id } : {}),
        referenceNumber,
      },
    };
  }
}
