export type OrderStatus =
  | "DRAFT"
  | "CONFIRMED"
  | "AWAITING_PAYMENT"
  | "CANCELLED"
  | "COMPLETED";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MerchantProfile {
  id: string | null;
  configured: boolean;
  name: string;
  displayName: string;
  contactNumber: string;
  email?: string;
  currency: "SGD";
  payNowConfig: {
    enabled: boolean;
    uen?: string;
    mobileNumber?: string;
    displayName?: string;
  };
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Customer {
  id: string;
  name: string;
  mobileNumber: string;
  email?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  itemName: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface Order {
  id: string;
  orderReference: string;
  customerId: string;
  customer: {
    id: string;
    name: string;
    mobileNumber: string;
    email?: string;
  } | null;
  items: OrderItem[];
  subtotalCents: number;
  totalAmountCents: number;
  currency: "SGD";
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalOrders: number;
  activeOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  recentOrders: Order[];
}
