import type {
  PaymentMethod,
  PaymentStatus,
} from "@/modules/payments/payment.model";

export interface CreateProviderPaymentInput {
  paymentId: string;
  orderId: string;
  orderReference: string;
  merchantId?: string;
  amountCents: number;
  currency: "SGD";
  paymentMethod: PaymentMethod;
  purpose?: string;
}

export interface CreateProviderPaymentResult {
  provider: string;
  providerReference: string;
  providerStatus: string;
  checkoutUrl?: string;
  expiresAt?: Date;
  simulated: boolean;
  metadata?: Record<string, unknown>;
}

export interface ProviderPaymentStatusResult {
  provider: string;
  providerReference: string;
  providerStatus: string;
  mappedStatus: PaymentStatus;
  paidAt?: Date;
  simulated: boolean;
  metadata?: Record<string, unknown>;
}

export interface VerifyWebhookNotificationInput {
  headers: Record<string, string | undefined>;
  rawBody: string;
}

export interface VerifyWebhookNotificationResult {
  verified: boolean;
  provider: string;
  eventId?: string;
  providerReference?: string;
  providerStatus?: string;
  mappedStatus?: PaymentStatus;
  amountCents?: number;
  currency?: string;
  orderReference?: string;
  paidAt?: Date;
  metadata?: Record<string, unknown>;
  reason?: string;
}

export interface PaymentProvider {
  readonly providerId: string;
  createPaymentRequest(
    input: CreateProviderPaymentInput,
  ): Promise<CreateProviderPaymentResult>;
  getPaymentStatus(
    providerReference: string,
  ): Promise<ProviderPaymentStatusResult>;
  verifyWebhookNotification(
    input: VerifyWebhookNotificationInput,
  ): Promise<VerifyWebhookNotificationResult>;
}
