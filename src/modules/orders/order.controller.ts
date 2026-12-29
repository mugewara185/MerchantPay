import { handleApiError } from "@/lib/api/errors";
import {
  created,
  ok,
  paginated,
  parseJsonBody,
  parseSearchParams,
} from "@/lib/api/response";
import {
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
  updateOrderSchema,
} from "@/modules/orders/order.schema";
import {
  createOrder,
  getDashboardSummary as fetchDashboardSummary,
  getOrderById as fetchOrderById,
  listOrders,
  updateOrder,
} from "@/modules/orders/order.service";

export async function postOrder(request: Request): Promise<Response> {
  try {
    const input = await parseJsonBody(request, createOrderSchema);
    const order = await createOrder(input);
    return created(order);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function getOrders(request: Request): Promise<Response> {
  try {
    const query = parseSearchParams(request.url, listOrdersQuerySchema);
    const result = await listOrders(query);
    return paginated(result.items, result.pagination);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function getOrderById(id: string): Promise<Response> {
  try {
    const parsed = orderIdParamSchema.parse({ id });
    const order = await fetchOrderById(parsed.id);
    return ok(order);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function patchOrder(
  request: Request,
  id: string,
): Promise<Response> {
  try {
    const parsed = orderIdParamSchema.parse({ id });
    const input = await parseJsonBody(request, updateOrderSchema);
    const order = await updateOrder(parsed.id, input);
    return ok(order);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function getDashboardSummary(): Promise<Response> {
  try {
    const summary = await fetchDashboardSummary();
    return ok(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
