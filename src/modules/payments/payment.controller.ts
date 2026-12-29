import { handleApiError, ValidationError } from "@/lib/api/errors";
import {
  created,
  ok,
  paginated,
  parseSearchParams,
} from "@/lib/api/response";
import {
  checkoutTokenParamSchema,
  createPaymentSchema,
  listOrderPaymentsQuerySchema,
  orderIdForPaymentParamSchema,
  paymentIdParamSchema,
} from "@/modules/payments/payment.schema";
import {
  createOrderPayment,
  getPaymentById as fetchPaymentById,
  getPublicCheckoutByToken,
  listPaymentsForOrder,
  processProviderWebhook,
} from "@/modules/payments/payment.service";

function withNoStore(response: Response): Response {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

async function parseOptionalPaymentBody(request: Request) {
  const rawText = await request.text();
  if (rawText.trim().length === 0) {
    return createPaymentSchema.parse({});
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new ValidationError("Invalid JSON request body");
  }

  return createPaymentSchema.parse(parsedJson);
}

export async function postOrderPayment(
  request: Request,
  orderId: string,
): Promise<Response> {
  try {
    const params = orderIdForPaymentParamSchema.parse({ orderId });
    const input = await parseOptionalPaymentBody(request);
    const payment = await createOrderPayment(params.orderId, input);
    return created(payment);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function getOrderPayments(
  request: Request,
  orderId: string,
): Promise<Response> {
  try {
    const params = orderIdForPaymentParamSchema.parse({ orderId });
    const query = parseSearchParams(request.url, listOrderPaymentsQuerySchema);
    const result = await listPaymentsForOrder(params.orderId, query);
    return paginated(result.items, result.pagination);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function getPaymentById(paymentId: string): Promise<Response> {
  try {
    const params = paymentIdParamSchema.parse({ paymentId });
    const payment = await fetchPaymentById(params.paymentId);
    return ok(payment);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function getPublicCheckout(token: string): Promise<Response> {
  try {
    const params = checkoutTokenParamSchema.parse({ token });
    const checkout = await getPublicCheckoutByToken(params.token);
    return withNoStore(ok(checkout));
  } catch (error) {
    return withNoStore(handleApiError(error));
  }
}

async function parseWebhookAndProcess(
  request: Request,
  providerId: string,
  options?: { updateOrderOnPaid?: boolean },
): Promise<Response> {
  try {
    const rawBody = await request.text();
    const headers: Record<string, string | undefined> = {};
    request.headers.forEach((value, key) => {
      headers[key] = value;
    });

    const result = await processProviderWebhook(
      providerId,
      headers,
      rawBody,
      options,
    );
    return ok(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function postMockPaymentWebhook(
  request: Request,
): Promise<Response> {
  return parseWebhookAndProcess(request, "mock");
}

export async function postHitPayPaymentWebhook(
  request: Request,
): Promise<Response> {
  return parseWebhookAndProcess(request, "hitpay", {
    updateOrderOnPaid: true,
  });
}
