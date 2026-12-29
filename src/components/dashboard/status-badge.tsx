import type { OrderStatus } from "@/components/dashboard/types";

const STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: "Draft",
  CONFIRMED: "Confirmed",
  AWAITING_PAYMENT: "Awaiting Payment",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
};

const STATUS_CLASS: Record<OrderStatus, string> = {
  DRAFT: "badge badge-draft",
  CONFIRMED: "badge badge-confirmed",
  AWAITING_PAYMENT: "badge badge-awaiting",
  CANCELLED: "badge badge-cancelled",
  COMPLETED: "badge badge-completed",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={STATUS_CLASS[status]}>{STATUS_LABELS[status]}</span>;
}
