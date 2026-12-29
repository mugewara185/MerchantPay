import { handleApiError } from "@/lib/api/errors";
import {
  created,
  ok,
  paginated,
  parseJsonBody,
  parseSearchParams,
} from "@/lib/api/response";
import {
  createCustomerSchema,
  customerIdParamSchema,
  listCustomersQuerySchema,
} from "@/modules/customers/customer.schema";
import {
  createCustomer,
  getCustomerById as fetchCustomerById,
  listCustomers,
} from "@/modules/customers/customer.service";

export async function postCustomer(request: Request): Promise<Response> {
  try {
    const input = await parseJsonBody(request, createCustomerSchema);
    const customer = await createCustomer(input);
    return created(customer);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function getCustomers(request: Request): Promise<Response> {
  try {
    const query = parseSearchParams(request.url, listCustomersQuerySchema);
    const result = await listCustomers(query);
    return paginated(result.items, result.pagination);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function getCustomerById(id: string): Promise<Response> {
  try {
    const parsed = customerIdParamSchema.parse({ id });
    const customer = await fetchCustomerById(parsed.id);
    return ok(customer);
  } catch (error) {
    return handleApiError(error);
  }
}
