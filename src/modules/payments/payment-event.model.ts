import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

import { PAYMENT_STATUSES } from "@/modules/payments/payment.model";

const paymentEventSchema = new Schema(
  {
    paymentId: {
      type: Schema.Types.ObjectId,
      ref: "Payment",
      required: true,
    },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    provider: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    providerEventId: {
      type: String,
      required: true,
      trim: true,
    },
    providerReference: {
      type: String,
      required: true,
      trim: true,
    },
    previousStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
    },
    newStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
    },
    verificationResult: {
      type: String,
      enum: ["VERIFIED"],
      required: true,
    },
    providerStatus: {
      type: String,
      required: true,
      trim: true,
    },
    confirmedAt: {
      type: Date,
      required: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      required: false,
    },
  },
  {
    timestamps: true,
  },
);

paymentEventSchema.index({ provider: 1, providerEventId: 1 }, { unique: true });
paymentEventSchema.index({ paymentId: 1, createdAt: -1 });

export type PaymentEventDocument = InferSchemaType<typeof paymentEventSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PaymentEventModel: Model<PaymentEventDocument> =
  (mongoose.models.PaymentEvent as Model<PaymentEventDocument> | undefined) ??
  mongoose.model<PaymentEventDocument>("PaymentEvent", paymentEventSchema);
