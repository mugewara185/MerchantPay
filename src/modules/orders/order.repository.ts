import mongoose from "mongoose";

import { connectToDatabase } from "@/lib/db/mongoose";
import type { CalculatedOrderItem } from "@/lib/money/sgd";
import "@/modules/customers/customer.model";
import {
  OrderCounterModel,
  OrderModel,
  type OrderDocument,
  type OrderStatus,
} from "@/modules/orders/order.model";
import type { ListOrdersQuery } from "@/modules/orders/order.schema";

const ORDER_SEQUENCE_ID = "order_reference";
const ORDER_SEQUENCE_START = 1000;

export interface PopulatedCustomerLean {
  _id: mongoose.Types.ObjectId;
  name: string;
  mobileNumber: string;
  email?: string;
}

export type OrderWithCustomerDocument = Omit<OrderDocument, "customerId"> & {
  customerId: mongoose.Types.ObjectId | PopulatedCustomerLean;
};

async function getNextOrderReference(): Promise<string> {
  const existing = await OrderCounterModel.findByIdAndUpdate(
    ORDER_SEQUENCE_ID,
    { $inc: { seq: 1 } },
    { new: true },
  ).lean();

  if (existing) {
    return `BK${existing.seq}`;
  }

  try {
    const initialized = await OrderCounterModel.create({
      _id: ORDER_SEQUENCE_ID,
      seq: ORDER_SEQUENCE_START + 1,
    });
    return `BK${initialized.seq}`;
  } catch (error) {
    const isDuplicate =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000;

    if (!isDuplicate) {
      throw error;
    }

    const retried = await OrderCounterModel.findByIdAndUpdate(
      ORDER_SEQUENCE_ID,
      { $inc: { seq: 1 } },
      { new: true },
    ).lean();

    if (!retried) {
      throw new Error("Failed to allocate order reference sequence");
    }

    return `BK${retried.seq}`;
  }
}

export interface CreateOrderPersistenceData {
  customerId: string;
  items: CalculatedOrderItem[];
  subtotalCents: number;
  totalAmountCents: number;
  currency: "SGD";
  status: OrderStatus;
  notes?: string;
}

export async function createOrderRecord(
  data: CreateOrderPersistenceData,
): Promise<OrderWithCustomerDocument> {
  await connectToDatabase();

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const orderReference = await getNextOrderReference();
    try {
      const created = await OrderModel.create({
        orderReference,
        customerId: data.customerId,
        items: data.items,
        subtotalCents: data.subtotalCents,
        totalAmountCents: data.totalAmountCents,
        currency: data.currency,
        status: data.status,
        ...(data.notes ? { notes: data.notes } : {}),
      });

      const populated = await OrderModel.findById(created._id)
        .populate("customerId", "name mobileNumber email")
        .lean();

      if (!populated) {
        throw new Error("Created order could not be retrieved");
      }

      return populated as unknown as OrderWithCustomerDocument;
    } catch (error) {
      const isDuplicateRef =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: unknown }).code === 11000;

      if (!isDuplicateRef || attempt === maxAttempts) {
        throw error;
      }
    }
  }

  throw new Error("Failed to generate a unique order reference");
}

export async function findOrderById(
  id: string,
  session?: mongoose.ClientSession,
): Promise<OrderWithCustomerDocument | null> {
  await connectToDatabase();
  const doc = await OrderModel.findById(id)
    .session(session ?? null)
    .populate("customerId", "name mobileNumber email")
    .lean();

  return doc as unknown as OrderWithCustomerDocument | null;
}

export async function findOrdersPaginated(
  query: ListOrdersQuery,
): Promise<{ items: OrderWithCustomerDocument[]; total: number }> {
  await connectToDatabase();

  const filter: Record<string, unknown> = {};
  if (query.status) {
    filter.status = query.status;
  }
  if (query.customerId) {
    filter.customerId = query.customerId;
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    OrderModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate("customerId", "name mobileNumber email")
      .lean(),
    OrderModel.countDocuments(filter),
  ]);

  return {
    items: items as unknown as OrderWithCustomerDocument[],
    total,
  };
}

export interface UpdateOrderPersistenceData {
  status?: OrderStatus;
  notes?: string | null;
  items?: CalculatedOrderItem[];
  subtotalCents?: number;
  totalAmountCents?: number;
}

export async function updateOrderById(
  id: string,
  data: UpdateOrderPersistenceData,
  expectedStatus?: OrderStatus,
  session?: mongoose.ClientSession,
): Promise<OrderWithCustomerDocument | null> {
  await connectToDatabase();

  const filter: Record<string, unknown> = { _id: id };
  if (expectedStatus !== undefined) {
    filter.status = expectedStatus;
  }

  const setFields: Record<string, unknown> = {};
  const unsetFields: Record<string, 1> = {};

  if (data.status !== undefined) {
    setFields.status = data.status;
  }
  if (data.items !== undefined) {
    setFields.items = data.items;
    setFields.subtotalCents = data.subtotalCents;
    setFields.totalAmountCents = data.totalAmountCents;
  }
  if (data.notes === null) {
    unsetFields.notes = 1;
  } else if (data.notes !== undefined) {
    setFields.notes = data.notes;
  }

  const updated = await OrderModel.findOneAndUpdate(
    filter,
    {
      ...(Object.keys(setFields).length > 0 ? { $set: setFields } : {}),
      ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
    },
    { new: true, runValidators: true, ...(session ? { session } : {}) },
  )
    .populate("customerId", "name mobileNumber email")
    .lean();

  return updated as unknown as OrderWithCustomerDocument | null;
}

export async function getOrderDashboardStats(): Promise<{
  totalOrders: number;
  activeOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  recentOrders: OrderWithCustomerDocument[];
}> {
  await connectToDatabase();

  const [totalOrders, activeOrders, completedOrders, cancelledOrders, recent] =
    await Promise.all([
      OrderModel.countDocuments({}),
      OrderModel.countDocuments({
        status: { $in: ["DRAFT", "CONFIRMED", "AWAITING_PAYMENT"] },
      }),
      OrderModel.countDocuments({ status: "COMPLETED" }),
      OrderModel.countDocuments({ status: "CANCELLED" }),
      OrderModel.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("customerId", "name mobileNumber email")
        .lean(),
    ]);

  return {
    totalOrders,
    activeOrders,
    completedOrders,
    cancelledOrders,
    recentOrders: recent as unknown as OrderWithCustomerDocument[],
  };
}
