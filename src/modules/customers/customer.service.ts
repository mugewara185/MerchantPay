import { NotFoundError } from "@/lib/api/errors";
import { buildPaginationMeta, type PaginationMeta } from "@/lib/validation/common";
import type { CustomerDocument } from "@/modules/customers/customer.model";
import {
  createCustomerRecord,
  findCustomerById,
  findCustomersPaginated,
} from "@/modules/customers/customer.repository";
import type {
  CreateCustomerInput,
  CustomerDto,
  ListCustomersQuery,
} from "@/modules/customers/customer.schema";

export function mapCustomerToDto(doc: CustomerDocument): CustomerDto {
  return {
    id: doc._id.toString(),
    name: doc.name,
    mobileNumber: doc.mobileNumber,
    ...(doc.email ? { email: doc.email } : {}),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

export async function createCustomer(
  input: CreateCustomerInput,
): Promise<CustomerDto> {
  const created = await createCustomerRecord(input);
  return mapCustomerToDto(created);
}

export async function getCustomerById(id: string): Promise<CustomerDto> {
  const customer = await findCustomerById(id);
  if (!customer) {
    throw new NotFoundError("Customer not found");
  }
  return mapCustomerToDto(customer);
}

export async function listCustomers(
  query: ListCustomersQuery,
): Promise<{ items: CustomerDto[]; pagination: PaginationMeta }> {
  const { items, total } = await findCustomersPaginated(query);
  return {
    items: items.map(mapCustomerToDto),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}
