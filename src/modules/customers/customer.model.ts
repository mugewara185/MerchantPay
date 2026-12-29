import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const customerSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
  },
  {
    timestamps: true,
  },
);

customerSchema.index({ mobileNumber: 1 });
customerSchema.index({ createdAt: -1 });
customerSchema.index({ name: 1 });

export type CustomerDocument = InferSchemaType<typeof customerSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CustomerModel: Model<CustomerDocument> =
  (mongoose.models.Customer as Model<CustomerDocument> | undefined) ??
  mongoose.model<CustomerDocument>("Customer", customerSchema);
