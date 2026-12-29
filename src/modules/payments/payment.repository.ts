import mongoose from "mongoose";

import { AppError } from "@/lib/api/errors";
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
  checkoutTokenHash?: string;
  checkoutUrl?: string;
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
    ...(data.checkoutTokenHash
      ? { checkoutTokenHash: data.checkoutTokenHash }
      : {}),
    ...(data.checkoutUrl ? { checkoutUrl: data.checkoutUrl } : {}),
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
  session?: mongoose.ClientSession,
): Promise<PaymentDocument | null> {
  await connectToDatabase();
  return PaymentModel.findOne({ provider, providerReference })
    .session(session ?? null)
    .lean();
}

export async function findPaymentEventByProviderEventId(
  provider: string,
  providerEventId: string,
  session?: mongoose.ClientSession,
): Promise<PaymentEventDocument | null> {
  await connectToDatabase();
  return PaymentEventModel.findOne({ provider, providerEventId })
    .session(session ?? null)
    .lean();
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
  session?: mongoose.ClientSession,
): Promise<PaymentEventDocument> {
  await connectToDatabase();
  const [created] = await PaymentEventModel.create([data], {
    ...(session ? { session } : {}),
  });
  return created.toObject();
}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  if (code === 20) {
    return true;
  }
  const message = error.message.toLowerCase();
  return (
    message.includes("replica set") ||
    message.includes("transactions are not supported") ||
    message.includes("transaction numbers are only allowed")
  );
}

export async function runInMongoTransaction<T>(
  work: (session: mongoose.ClientSession) => Promise<T>,
): Promise<T> {
  await connectToDatabase();
  const session = await mongoose.startSession();

  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      throw new AppError(
        503,
        "TRANSACTIONS_UNSUPPORTED",
        "MongoDB transactions are required for atomic webhook processing and are not supported by this standalone MongoDB deployment. Use a replica set or MongoDB Atlas.",
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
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
  session?: mongoose.ClientSession,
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
    { new: true, runValidators: true, ...(session ? { session } : {}) },
  ).lean();
}
