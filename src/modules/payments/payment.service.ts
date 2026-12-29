import mongoose from "mongoose";

import { ConflictError, GoneError, NotFoundError } from "@/lib/api/errors";
import { getEnv } from "@/lib/env";
import { DEFAULT_CURRENCY } from "@/lib/money/sgd";
import {
  buildPaginationMeta,
  type PaginationMeta,
} from "@/lib/validation/common";
import { findPrimaryMerchant } from "@/modules/merchants/merchant.repository";
import { findOrderById } from "@/modules/orders/order.repository";
import {
  buildPaymentUrl,
  generateCheckoutToken,
  hashCheckoutToken,
} from "@/modules/payments/checkout-token";
import type {
  PaymentDocument,
  PaymentStatus,
} from "@/modules/payments/payment.model";
import {
  createPaymentRecord,
  findPaymentByCheckoutTokenHash,
  findPaymentById,
  findPaymentsByOrderPaginated,
  findPendingPaymentByOrderId,
} from "@/modules/payments/payment.repository";
import type {
  CreatedPaymentDto,
  CreatePaymentInput,
  ListOrderPaymentsQuery,
  PaymentDto,
  PublicCheckoutDto,
} from "@/modules/payments/payment.schema";
import { getConfiguredPaymentProvider } from "@/modules/payments/providers/payment-provider.registry";

export const ALLOWED_PAYMENT_TRANSITIONS: Record<
  PaymentStatus,
  readonly PaymentStatus[]
> = {
  PENDING: ["PAID", "FAILED", "CANCELLED", "EXPIRED"],
  PAID: ["REFUNDED"],
  FAILED: [],
  CANCELLED: [],
  EXPIRED: [],
  REFUNDED: [],
};

export function isTerminalPaymentStatus(status: PaymentStatus): boolean {
  return ALLOWED_PAYMENT_TRANSITIONS[status].length === 0;
}

export function assertValidPaymentStatusTransition(
  currentStatus: PaymentStatus,
  nextStatus: PaymentStatus,
): void {
  if (currentStatus === nextStatus) {
    return;
  }

  const allowed = ALLOWED_PAYMENT_TRANSITIONS[currentStatus];
  if (!allowed.includes(nextStatus)) {
    throw new ConflictError(
      `Cannot transition payment from ${currentStatus} to ${nextStatus}`,
      {
        currentStatus,
        requestedStatus: nextStatus,
        allowedTransitions: allowed,
      },
    );
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function mapPaymentToDto(doc: PaymentDocument): PaymentDto {
  const metadata =
    doc.providerMetadata && typeof doc.providerMetadata === "object"
      ? (doc.providerMetadata as Record<string, unknown>)
      : undefined;

  return {
    id: doc._id.toString(),
    orderId: doc.orderId.toString(),
    ...(doc.merchantId ? { merchantId: doc.merchantId.toString() } : {}),
    amountCents: doc.amountCents,
    currency: doc.currency === "SGD" ? "SGD" : DEFAULT_CURRENCY,
    status: doc.status,
    provider: doc.provider,
    providerReference: doc.providerReference,
    providerStatus: doc.providerStatus,
    paymentMethod: doc.paymentMethod,
    simulated: doc.provider === "mock" || metadata?.simulated === true,
    ...(metadata ? { providerMetadata: metadata } : {}),
    ...(doc.expiresAt
      ? { expiresAt: new Date(doc.expiresAt).toISOString() }
      : {}),
    ...(doc.paidAt ? { paidAt: new Date(doc.paidAt).toISOString() } : {}),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

const DEFAULT_CHECKOUT_EXPIRY_MINUTES = 30;

export async function createOrderPayment(
  orderId: string,
  input: CreatePaymentInput,
): Promise<CreatedPaymentDto> {
  const order = await findOrderById(orderId);
  if (!order) {
    throw new NotFoundError("Order not found");
  }

  if (order.status !== "AWAITING_PAYMENT") {
    throw new ConflictError(
      `Payments can only be created for orders in AWAITING_PAYMENT status (current: ${order.status})`,
      {
        orderId,
        orderStatus: order.status,
      },
    );
  }

  const existingPending = await findPendingPaymentByOrderId(orderId);
  if (existingPending) {
    throw new ConflictError(
      "An active pending payment already exists for this order",
      {
        orderId,
        existingPaymentId: existingPending._id.toString(),
      },
    );
  }

  const merchant = await findPrimaryMerchant();
  const paymentObjectId = new mongoose.Types.ObjectId();
  const provider = getConfiguredPaymentProvider();

  const providerResult = await provider.createPaymentRequest({
    paymentId: paymentObjectId.toString(),
    orderId,
    orderReference: order.orderReference,
    ...(merchant ? { merchantId: merchant._id.toString() } : {}),
    amountCents: order.totalAmountCents,
    currency: DEFAULT_CURRENCY,
    paymentMethod: input.paymentMethod,
  });

  const rawToken = generateCheckoutToken();
  const checkoutTokenHash = hashCheckoutToken(rawToken);
  const expiresAt =
    providerResult.expiresAt ??
    new Date(Date.now() + DEFAULT_CHECKOUT_EXPIRY_MINUTES * 60 * 1000);

  try {
    const created = await createPaymentRecord({
      _id: paymentObjectId,
      orderId,
      ...(merchant ? { merchantId: merchant._id.toString() } : {}),
      amountCents: order.totalAmountCents,
      currency: DEFAULT_CURRENCY,
      status: "PENDING",
      provider: providerResult.provider,
      providerReference: providerResult.providerReference,
      providerStatus: providerResult.providerStatus,
      paymentMethod: input.paymentMethod,
      ...(providerResult.metadata
        ? { providerMetadata: providerResult.metadata }
        : {}),
      checkoutTokenHash,
      expiresAt,
    });

    const dto = mapPaymentToDto(created);
    return {
      ...dto,
      paymentUrl: buildPaymentUrl(getEnv().APP_BASE_URL, rawToken),
    };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ConflictError(
        "An active pending payment already exists for this order",
      );
    }
    throw error;
  }
}

export async function getPublicCheckoutByToken(
  rawToken: string,
): Promise<PublicCheckoutDto> {
  const tokenHash = hashCheckoutToken(rawToken);
  const payment = await findPaymentByCheckoutTokenHash(tokenHash);

  if (!payment) {
    throw new NotFoundError("Payment link not found");
  }

  const isExpired =
    payment.status === "EXPIRED" ||
    (payment.status === "PENDING" &&
      payment.expiresAt !== undefined &&
      payment.expiresAt !== null &&
      new Date(payment.expiresAt).getTime() <= Date.now());

  if (isExpired) {
    throw new GoneError("This payment link has expired");
  }

  if (
    payment.status === "CANCELLED" ||
    payment.status === "FAILED" ||
    payment.status === "REFUNDED"
  ) {
    throw new GoneError(
      `This payment link is no longer available (status: ${payment.status})`,
    );
  }

  const [order, merchant] = await Promise.all([
    findOrderById(payment.orderId.toString()),
    findPrimaryMerchant(),
  ]);

  if (!order || order.status === "CANCELLED") {
    throw new GoneError("This payment link is no longer available");
  }

  return {
    orderReference: order.orderReference,
    merchantDisplayName: merchant?.displayName ?? "MerchantPay Bakery",
    items: order.items.map((item) => ({
      itemName: item.itemName,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents: item.lineTotalCents,
    })),
    subtotalCents: order.subtotalCents,
    totalAmountCents: payment.amountCents,
    currency: payment.currency === "SGD" ? "SGD" : DEFAULT_CURRENCY,
    paymentStatus: payment.status,
    paymentMethod: payment.paymentMethod,
    simulated: payment.provider === "mock",
    ...(payment.expiresAt
      ? { expiresAt: new Date(payment.expiresAt).toISOString() }
      : {}),
  };
}

export async function getPaymentById(paymentId: string): Promise<PaymentDto> {
  const payment = await findPaymentById(paymentId);
  if (!payment) {
    throw new NotFoundError("Payment not found");
  }
  return mapPaymentToDto(payment);
}

export async function listPaymentsForOrder(
  orderId: string,
  query: ListOrderPaymentsQuery,
): Promise<{ items: PaymentDto[]; pagination: PaginationMeta }> {
  const order = await findOrderById(orderId);
  if (!order) {
    throw new NotFoundError("Order not found");
  }

  const { items, total } = await findPaymentsByOrderPaginated(orderId, query);
  return {
    items: items.map(mapPaymentToDto),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}
