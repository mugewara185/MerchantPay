import type {
  Customer,
  DashboardSummary,
  MerchantProfile,
  Order,
  OrderStatus,
  PaginationMeta,
} from "@/components/dashboard/types";

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => ({}))) as T &
    ApiErrorPayload;

  if (!response.ok) {
    throw new Error(
      payload.error?.message ?? `Request failed (${response.status})`,
    );
  }

  return payload;
}

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  const res = await requestJson<{ data: DashboardSummary }>(
    "/api/v1/dashboard/summary",
  );
  return res.data;
}

export async function fetchMerchantProfile(): Promise<MerchantProfile> {
  const res = await requestJson<{ data: MerchantProfile }>("/api/v1/merchant");
  return res.data;
}

export async function saveMerchantProfile(input: {
  name: string;
  displayName: string;
  contactNumber: string;
  email?: string;
  payNowConfig: {
    enabled: boolean;
    uen?: string;
    mobileNumber?: string;
    displayName?: string;
  };
}): Promise<MerchantProfile> {
  const res = await requestJson<{ data: MerchantProfile }>("/api/v1/merchant", {
    method: "PUT",
    body: JSON.stringify({
      ...input,
      currency: "SGD",
    }),
  });
  return res.data;
}

export async function fetchCustomers(params: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<{ data: Customer[]; pagination: PaginationMeta }> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.search?.trim()) searchParams.set("search", params.search.trim());

  return requestJson<{ data: Customer[]; pagination: PaginationMeta }>(
    `/api/v1/customers?${searchParams.toString()}`,
  );
}

export async function createCustomer(input: {
  name: string;
  mobileNumber: string;
  email?: string;
}): Promise<Customer> {
  const res = await requestJson<{ data: Customer }>("/api/v1/customers", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function fetchOrders(params: {
  page?: number;
  limit?: number;
  status?: OrderStatus | "";
}): Promise<{ data: Order[]; pagination: PaginationMeta }> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set("page", String(params.page));
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.status) searchParams.set("status", params.status);

  return requestJson<{ data: Order[]; pagination: PaginationMeta }>(
    `/api/v1/orders?${searchParams.toString()}`,
  );
}

export async function fetchOrderById(id: string): Promise<Order> {
  const res = await requestJson<{ data: Order }>(`/api/v1/orders/${id}`);
  return res.data;
}

export async function createOrder(input: {
  customerId: string;
  items: Array<{
    itemName: string;
    quantity: number;
    unitPriceCents: number;
  }>;
  status: "DRAFT" | "CONFIRMED";
  notes?: string;
}): Promise<Order> {
  const res = await requestJson<{ data: Order }>("/api/v1/orders", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function updateOrder(
  id: string,
  input: {
    status?: OrderStatus;
    notes?: string | null;
  },
): Promise<Order> {
  const res = await requestJson<{ data: Order }>(`/api/v1/orders/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return res.data;
}
