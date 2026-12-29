import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const ORDER_STATUSES = [
  "DRAFT",
  "CONFIRMED",
  "AWAITING_PAYMENT",
  "CANCELLED",
  "COMPLETED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const orderItemSchema = new Schema(
  {
    itemName: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPriceCents: {
      type: Number,
      required: true,
      min: 0,
    },
    lineTotalCents: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderReference: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (value: unknown[]) =>
          Array.isArray(value) && value.length > 0,
        message: "Order must contain at least one item",
      },
    },
    subtotalCents: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmountCents: {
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
      enum: ORDER_STATUSES,
      required: true,
      default: "DRAFT",
    },
    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

orderSchema.index({ orderReference: 1 }, { unique: true });
orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });

export type OrderDocument = InferSchemaType<typeof orderSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const OrderModel: Model<OrderDocument> =
  (mongoose.models.Order as Model<OrderDocument> | undefined) ??
  mongoose.model<OrderDocument>("Order", orderSchema);

const orderCounterSchema = new Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    seq: {
      type: Number,
      required: true,
      default: 1000,
    },
  },
  { versionKey: false },
);

export type OrderCounterDocument = InferSchemaType<typeof orderCounterSchema>;

export const OrderCounterModel: Model<OrderCounterDocument> =
  (mongoose.models.OrderCounter as Model<OrderCounterDocument> | undefined) ??
  mongoose.model<OrderCounterDocument>("OrderCounter", orderCounterSchema);
