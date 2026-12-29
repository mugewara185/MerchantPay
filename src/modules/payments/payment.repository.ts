import mongoose from "mongoose";

import { connectToDatabase } from "@/lib/db/mongoose";
import {
  PaymentEventModel,
  type PaymentEventDocument,
} from "@/modules/payments/payment-event.model";
import {
  PaymentModel,
  type PaymentDocument,
  type PaymentMethod,
  type PaymentStatus,
} from "@/modules/payments/payment.model";
import type { ListOrderPaymentsQuery } from "@/modules/payments/payment.schema";

export interface CreatePaymentPersistenceData {
  _id: mongoose.Types.ObjectId;
  orderId: string;
  merchantId?: string;
  amountCents: number;
  currency: "SGD";
  status: PaymentStatus;
  provider: string;
  providerReference: string;
  providerStatus: string;
  paymentMethod: PaymentMethod;
  providerMetadata?: Record<string, unknown>;
  checkoutTokenHash: string;
  expiresAt?: Date;
}

export async function createPaymentRecord(
  data: CreatePaymentPersistenceData,
): Promise<PaymentDocument> {
  await connectToDatabase();

  const created = await PaymentModel.create({
    _id: data._id,
    orderId: data.orderId,
    ...(data.merchantId ? { merchantId: data.merchantId } : {}),
    amountCents: data.amountCents,
    currency: data.currency,
    status: data.status,
    provider: data.provider,
    providerReference: data.providerReference,
    providerStatus: data.providerStatus,
    paymentMethod: data.paymentMethod,
    ...(data.providerMetadata
      ? { providerMetadata: data.providerMetadata }
      : {}),
    checkoutTokenHash: data.checkoutTokenHash,
    ...(data.expiresAt ? { expiresAt: data.expiresAt } : {}),
  });

  return created.toObject();
}

export async function findPaymentById(
  paymentId: string,
): Promise<PaymentDocument | null> {
  await connectToDatabase();
  return PaymentModel.findById(paymentId).lean();
}

export async function findPaymentByCheckoutTokenHash(
  checkoutTokenHash: string,
): Promise<PaymentDocument | null> {
  await connectToDatabase();
  return PaymentModel.findOne({ checkoutTokenHash }).lean();
}

export async function findPaymentByProviderReference(
  provider: string,
  providerReference: string,
): Promise<PaymentDocument | null> {
  await connectToDatabase();
  return PaymentModel.findOne({ provider, providerReference }).lean();
}

export async function findPaymentEventByProviderEventId(
  provider: string,
  providerEventId: string,
): Promise<PaymentEventDocument | null> {
  await connectToDatabase();
  return PaymentEventModel.findOne({ provider, providerEventId }).lean();
}

export interface CreatePaymentEventData {
  paymentId: string;
  orderId: string;
  provider: string;
  providerEventId: string;
  providerReference: string;
  previousStatus: PaymentStatus;
  newStatus: PaymentStatus;
  verificationResult: "VERIFIED";
  providerStatus: string;
  confirmedAt: Date;
  metadata?: Record<string, unknown>;
}

export async function createPaymentEventRecord(
  data: CreatePaymentEventData,
): Promise<PaymentEventDocument> {
  await connectToDatabase();
  const created = await PaymentEventModel.create(data);
  return created.toObject();
}

export async function deletePaymentEventById(eventId: string): Promise<void> {
  await connectToDatabase();
  await PaymentEventModel.deleteOne({ _id: eventId });
}

export async function findPendingPaymentByOrderId(
  orderId: string,
): Promise<PaymentDocument | null> {
  await connectToDatabase();
  return PaymentModel.findOne({ orderId, status: "PENDING" }).lean();
}

export async function findPaymentsByOrderPaginated(
  orderId: string,
  query: ListOrderPaymentsQuery,
): Promise<{ items: PaymentDocument[]; total: number }> {
  await connectToDatabase();

  const filter = { orderId };
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    PaymentModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    PaymentModel.countDocuments(filter),
  ]);

  return { items, total };
}

export async function updatePaymentStatusConditionally(
  paymentId: string,
  expectedStatus: PaymentStatus,
  nextStatus: PaymentStatus,
  extra?: {
    providerStatus?: string;
    paidAt?: Date;
    providerMetadata?: Record<string, unknown>;
  },
): Promise<PaymentDocument | null> {
  await connectToDatabase();

  const setFields: Record<string, unknown> = {
    status: nextStatus,
  };

  if (extra?.providerStatus !== undefined) {
    setFields.providerStatus = extra.providerStatus;
  }
  if (extra?.paidAt !== undefined) {
    setFields.paidAt = extra.paidAt;
  }
  if (extra?.providerMetadata !== undefined) {
    setFields.providerMetadata = extra.providerMetadata;
  }

  return PaymentModel.findOneAndUpdate(
    { _id: paymentId, status: expectedStatus },
    { $set: setFields },
    { new: true, runValidators: true },
  ).lean();
}
