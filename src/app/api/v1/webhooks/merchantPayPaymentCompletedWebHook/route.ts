import { postHitPayPaymentWebhook } from "@/modules/payments/payment.controller";

export async function POST(request: Request) {
  return postHitPayPaymentWebhook(request);
}
