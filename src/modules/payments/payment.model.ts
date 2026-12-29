import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const PAYMENT_STATUSES = [
  "PENDING",
  "PAID",
  "FAILED",
  "CANCELLED",
  "EXPIRED",
  "REFUNDED",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["PAYNOW", "UNSPECIFIED"] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const paymentSchema = new Schema(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    merchantId: {
      type: Schema.Types.ObjectId,
      ref: "Merchant",
      required: false,
    },
    amountCents: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      enum: ["SGD"],
      required: true,
      default: "SGD",
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      required: true,
      default: "PENDING",
    },
    provider: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    providerReference: {
      type: String,
      required: true,
      trim: true,
    },
    providerStatus: {
      type: String,
      required: true,
      trim: true,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
      default: "PAYNOW",
    },
    providerMetadata: {
      type: Schema.Types.Mixed,
      required: false,
    },
    checkoutTokenHash: {
      type: String,
      required: false,
      trim: true,
    },
    checkoutUrl: {
      type: String,
      required: false,
      trim: true,
    },
    expiresAt: {
      type: Date,
      required: false,
    },
    paidAt: {
      type: Date,
      required: false,
    },
  },
  {
    timestamps: true,
  },
);

paymentSchema.index({ orderId: 1, createdAt: -1 });
paymentSchema.index({ provider: 1, providerReference: 1 }, { unique: true });
paymentSchema.index(
  { checkoutTokenHash: 1 },
  { unique: true, sparse: true },
);
paymentSchema.index(
  { orderId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "PENDING" },
  },
);

export type PaymentDocument = InferSchemaType<typeof paymentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PaymentModel: Model<PaymentDocument> =
  (mongoose.models.Payment as Model<PaymentDocument> | undefined) ??
  mongoose.model<PaymentDocument>("Payment", paymentSchema);
