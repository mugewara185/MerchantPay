import { AppError } from "@/lib/api/errors";
import { getEnv } from "@/lib/env";
import { HitPayPaymentProvider } from "@/modules/payments/providers/hitpay-payment.provider";
import { MockPaymentProvider } from "@/modules/payments/providers/mock-payment.provider";
import type { PaymentProvider } from "@/modules/payments/providers/payment-provider.interface";

const mockProvider = new MockPaymentProvider();
const hitPayProvider = new HitPayPaymentProvider();

const PROVIDER_REGISTRY: Record<string, PaymentProvider> = {
  mock: mockProvider,
  hitpay: hitPayProvider,
};

export function getConfiguredPaymentProvider(
  providerId?: string,
): PaymentProvider {
  const selectedId = (providerId ?? getEnv().PAYMENT_PROVIDER).toLowerCase();
  const provider = PROVIDER_REGISTRY[selectedId];

  if (!provider) {
    throw new AppError(
      500,
      "UNSUPPORTED_PAYMENT_PROVIDER",
      `Configured payment provider "${selectedId}" is not registered`,
    );
  }

  return provider;
}
