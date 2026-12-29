import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const MERCHANT_SINGLETON_KEY = "default" as const;

const payNowConfigSchema = new Schema(
  {
    enabled: { type: Boolean, required: true, default: false },
    uen: { type: String, trim: true },
    mobileNumber: { type: String, trim: true },
    displayName: { type: String, trim: true },
  },
  { _id: false },
);

const merchantSchema = new Schema(
  {
    singletonKey: {
      type: String,
      required: true,
      default: MERCHANT_SINGLETON_KEY,
      immutable: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    contactNumber: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    currency: {
      type: String,
      enum: ["SGD"],
      required: true,
      default: "SGD",
    },
    payNowConfig: {
      type: payNowConfigSchema,
      required: true,
      default: () => ({ enabled: false }),
    },
  },
  {
    timestamps: true,
  },
);

merchantSchema.index({ singletonKey: 1 }, { unique: true });

export type MerchantDocument = InferSchemaType<typeof merchantSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const MerchantModel: Model<MerchantDocument> =
  (mongoose.models.Merchant as Model<MerchantDocument> | undefined) ??
  mongoose.model<MerchantDocument>("Merchant", merchantSchema);
