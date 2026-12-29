import type {
  CreateProviderPaymentInput,
  CreateProviderPaymentResult,
  PaymentProvider,
  ProviderPaymentStatusResult,
  VerifyWebhookNotificationInput,
  VerifyWebhookNotificationResult,
} from "@/modules/payments/providers/payment-provider.interface";

const MOCK_EXPIRY_MINUTES = 30;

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
    _input: VerifyWebhookNotificationInput,
  ): Promise<VerifyWebhookNotificationResult> {
    void _input;
    return {
      verified: false,
      provider: this.providerId,
      reason: "Mock provider does not accept or verify live webhooks.",
    };
  }
}
