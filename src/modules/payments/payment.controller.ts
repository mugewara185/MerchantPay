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
} from "@/modules/payments/payment.service";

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
    return ok(checkout);
  } catch (error) {
    return handleApiError(error);
  }
}
