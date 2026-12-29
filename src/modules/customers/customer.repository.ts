import { connectToDatabase } from "@/lib/db/mongoose";
import {
  CustomerModel,
  type CustomerDocument,
} from "@/modules/customers/customer.model";
import type {
  CreateCustomerInput,
  ListCustomersQuery,
} from "@/modules/customers/customer.schema";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function createCustomerRecord(
  input: CreateCustomerInput,
): Promise<CustomerDocument> {
  await connectToDatabase();
  const created = await CustomerModel.create({
    name: input.name,
    mobileNumber: input.mobileNumber,
    ...(input.email ? { email: input.email } : {}),
  });

  return created.toObject();
}

export async function findCustomerById(
  id: string,
): Promise<CustomerDocument | null> {
  await connectToDatabase();
  return CustomerModel.findById(id).lean();
}

export async function customerExistsById(id: string): Promise<boolean> {
  await connectToDatabase();
  const existing = await CustomerModel.exists({ _id: id });
  return existing !== null;
}

export async function findCustomersPaginated(
  query: ListCustomersQuery,
): Promise<{ items: CustomerDocument[]; total: number }> {
  await connectToDatabase();

  const filter: Record<string, unknown> = {};
  if (query.search) {
    const pattern = new RegExp(escapeRegExp(query.search), "i");
    filter.$or = [{ name: pattern }, { mobileNumber: pattern }];
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    CustomerModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    CustomerModel.countDocuments(filter),
  ]);

  return { items, total };
}
