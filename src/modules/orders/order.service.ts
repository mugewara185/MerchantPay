import { ConflictError, NotFoundError } from "@/lib/api/errors";
import { calculateOrderTotals, DEFAULT_CURRENCY } from "@/lib/money/sgd";
import { buildPaginationMeta, type PaginationMeta } from "@/lib/validation/common";
import { customerExistsById } from "@/modules/customers/customer.repository";
import type { OrderStatus } from "@/modules/orders/order.model";
import {
  createOrderRecord,
  findOrderById,
  findOrdersPaginated,
  getOrderDashboardStats,
  updateOrderById,
  type OrderWithCustomerDocument,
  type PopulatedCustomerLean,
  type UpdateOrderPersistenceData,
} from "@/modules/orders/order.repository";
import type {
  CreateOrderInput,
  DashboardSummaryDto,
  ListOrdersQuery,
  OrderCustomerSummaryDto,
  OrderDto,
  UpdateOrderInput,
} from "@/modules/orders/order.schema";

export const ALLOWED_ORDER_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  DRAFT: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["AWAITING_PAYMENT", "CANCELLED"],
  AWAITING_PAYMENT: ["CANCELLED", "COMPLETED"],
  CANCELLED: [],
  COMPLETED: [],
};

function isPopulatedCustomer(
  customer: OrderWithCustomerDocument["customerId"],
): customer is PopulatedCustomerLean {
  return (
    typeof customer === "object" &&
    customer !== null &&
    "name" in customer &&
    "mobileNumber" in customer
  );
}

function mapOrderToDto(doc: OrderWithCustomerDocument): OrderDto {
  let customer: OrderCustomerSummaryDto | null = null;
  let customerId: string;

  if (isPopulatedCustomer(doc.customerId)) {
    customerId = doc.customerId._id.toString();
    customer = {
      id: customerId,
      name: doc.customerId.name,
      mobileNumber: doc.customerId.mobileNumber,
      ...(doc.customerId.email ? { email: doc.customerId.email } : {}),
    };
  } else {
    customerId = doc.customerId.toString();
  }

  return {
    id: doc._id.toString(),
    orderReference: doc.orderReference,
    customerId,
    customer,
    items: doc.items.map((item) => ({
      itemName: item.itemName,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      lineTotalCents: item.lineTotalCents,
    })),
    subtotalCents: doc.subtotalCents,
    totalAmountCents: doc.totalAmountCents,
    currency: doc.currency === "SGD" ? "SGD" : DEFAULT_CURRENCY,
    status: doc.status,
    ...(doc.notes ? { notes: doc.notes } : {}),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function assertValidStatusTransition(
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
): void {
  if (currentStatus === nextStatus) {
    return;
  }

  const allowed = ALLOWED_ORDER_TRANSITIONS[currentStatus];
  if (!allowed.includes(nextStatus)) {
    throw new ConflictError(
      `Cannot transition order from ${currentStatus} to ${nextStatus}`,
      {
        currentStatus,
        requestedStatus: nextStatus,
        allowedTransitions: allowed,
      },
    );
  }
}

export async function createOrder(input: CreateOrderInput): Promise<OrderDto> {
  const customerExists = await customerExistsById(input.customerId);
  if (!customerExists) {
    throw new NotFoundError("Customer not found");
  }

  const totals = calculateOrderTotals(input.items);

  const created = await createOrderRecord({
    customerId: input.customerId,
    items: totals.items,
    subtotalCents: totals.subtotalCents,
    totalAmountCents: totals.totalAmountCents,
    currency: DEFAULT_CURRENCY,
    status: input.status,
    notes: input.notes,
  });

  return mapOrderToDto(created);
}

export async function getOrderById(id: string): Promise<OrderDto> {
  const order = await findOrderById(id);
  if (!order) {
    throw new NotFoundError("Order not found");
  }
  return mapOrderToDto(order);
}

export async function listOrders(
  query: ListOrdersQuery,
): Promise<{ items: OrderDto[]; pagination: PaginationMeta }> {
  const { items, total } = await findOrdersPaginated(query);
  return {
    items: items.map(mapOrderToDto),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function updateOrder(
  id: string,
  input: UpdateOrderInput,
): Promise<OrderDto> {
  const existing = await findOrderById(id);
  if (!existing) {
    throw new NotFoundError("Order not found");
  }

  if (input.status !== undefined) {
    assertValidStatusTransition(existing.status, input.status);
  }

  if (input.items !== undefined && existing.status !== "DRAFT") {
    throw new ConflictError(
      `Order items can only be modified while status is DRAFT (current: ${existing.status})`,
    );
  }

  const updatePayload: UpdateOrderPersistenceData = {};

  if (input.status !== undefined && input.status !== existing.status) {
    updatePayload.status = input.status;
  }

  if (input.notes !== undefined) {
    updatePayload.notes = input.notes;
  }

  if (input.items !== undefined) {
    const totals = calculateOrderTotals(input.items);
    updatePayload.items = totals.items;
    updatePayload.subtotalCents = totals.subtotalCents;
    updatePayload.totalAmountCents = totals.totalAmountCents;
  }

  if (Object.keys(updatePayload).length === 0) {
    return mapOrderToDto(existing);
  }

  const requiresStatusGuard =
    updatePayload.status !== undefined || updatePayload.items !== undefined;
  const expectedStatus = requiresStatusGuard ? existing.status : undefined;

  const updated = await updateOrderById(id, updatePayload, expectedStatus);
  if (!updated) {
    if (expectedStatus !== undefined) {
      const latest = await findOrderById(id);
      if (!latest) {
        throw new NotFoundError("Order not found");
      }
      throw new ConflictError(
        `Order status changed concurrently (expected ${expectedStatus}, found ${latest.status}). Please refresh and try again.`,
        {
          expectedStatus,
          currentStatus: latest.status,
        },
      );
    }
    throw new NotFoundError("Order not found");
  }

  return mapOrderToDto(updated);
}

export async function getDashboardSummary(): Promise<DashboardSummaryDto> {
  const stats = await getOrderDashboardStats();
  return {
    totalOrders: stats.totalOrders,
    activeOrders: stats.activeOrders,
    completedOrders: stats.completedOrders,
    cancelledOrders: stats.cancelledOrders,
    recentOrders: stats.recentOrders.map(mapOrderToDto),
  };
}
