"use client";

import { useState } from "react";

import { updateOrder } from "@/components/dashboard/api-client";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import type { Order, OrderStatus } from "@/components/dashboard/types";
import { formatSgdFromCents } from "@/lib/money/sgd";

interface TransitionOption {
  nextStatus: OrderStatus;
  label: string;
  tone: "primary" | "danger";
}

const TRANSITION_ACTIONS: Record<OrderStatus, TransitionOption[]> = {
  DRAFT: [
    { nextStatus: "CONFIRMED", label: "Confirm Order", tone: "primary" },
    { nextStatus: "CANCELLED", label: "Cancel Order", tone: "danger" },
  ],
  CONFIRMED: [
    {
      nextStatus: "AWAITING_PAYMENT",
      label: "Mark Awaiting Payment",
      tone: "primary",
    },
    { nextStatus: "CANCELLED", label: "Cancel Order", tone: "danger" },
  ],
  AWAITING_PAYMENT: [
    { nextStatus: "COMPLETED", label: "Mark Completed", tone: "primary" },
    { nextStatus: "CANCELLED", label: "Cancel Order", tone: "danger" },
  ],
  CANCELLED: [],
  COMPLETED: [],
};

interface OrderDetailsModalProps {
  order: Order;
  onClose: () => void;
  onOrderUpdated: (updated: Order) => void;
}

export function OrderDetailsModal({
  order,
  onClose,
  onOrderUpdated,
}: OrderDetailsModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState(order.notes ?? "");

  const actions = TRANSITION_ACTIONS[order.status];

  async function handleStatusChange(nextStatus: OrderStatus) {
    setSubmitting(true);
    setError(null);
    try {
      const updated = await updateOrder(order.id, { status: nextStatus });
      onOrderUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update order");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveNotes(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const updated = await updateOrder(order.id, {
        notes: notes.trim() ? notes.trim() : null,
      });
      onOrderUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save notes");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-details-title"
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <p className="eyebrow">Order Details</p>
            <h2 id="order-details-title" className="mono-ref">
              {order.orderReference}
            </h2>
          </div>
          <div className="modal-header-actions">
            <OrderStatusBadge status={order.status} />
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onClose}
              disabled={submitting}
            >
              Close
            </button>
          </div>
        </div>

        {error && <p className="alert alert-error">{error}</p>}

        <div className="detail-grid">
          <div className="detail-box">
            <span className="detail-label">Customer</span>
            <strong>{order.customer?.name ?? "Unknown customer"}</strong>
            <span className="muted-text">
              {order.customer?.mobileNumber ?? "—"}
            </span>
            {order.customer?.email && (
              <span className="muted-text">{order.customer.email}</span>
            )}
          </div>
          <div className="detail-box">
            <span className="detail-label">Order Summary</span>
            <strong>{formatSgdFromCents(order.totalAmountCents)}</strong>
            <span className="muted-text">Currency: {order.currency}</span>
            <span className="muted-text">
              Created: {new Date(order.createdAt).toLocaleString("en-SG")}
            </span>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th className="num">Qty</th>
                <th className="num">Unit Price</th>
                <th className="num">Line Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, idx) => (
                <tr key={`${item.itemName}-${idx}`}>
                  <td>{item.itemName}</td>
                  <td className="num">{item.quantity}</td>
                  <td className="num">
                    {formatSgdFromCents(item.unitPriceCents)}
                  </td>
                  <td className="num">
                    {formatSgdFromCents(item.lineTotalCents)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="num">
                  <strong>Subtotal</strong>
                </td>
                <td className="num">
                  <strong>{formatSgdFromCents(order.subtotalCents)}</strong>
                </td>
              </tr>
              <tr>
                <td colSpan={3} className="num">
                  <strong>Total ({order.currency})</strong>
                </td>
                <td className="num">
                  <strong>{formatSgdFromCents(order.totalAmountCents)}</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <form onSubmit={handleSaveNotes} className="notes-form">
          <label htmlFor="order-notes-input" className="field-label">
            Order Notes
          </label>
          <div className="notes-row">
            <input
              id="order-notes-input"
              type="text"
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Pickup time, cake inscription, dietary notes..."
              maxLength={500}
            />
            <button
              type="submit"
              className="btn btn-secondary"
              disabled={submitting}
            >
              Save Notes
            </button>
          </div>
        </form>

        <div className="modal-footer">
          {actions.length === 0 ? (
            <p className="muted-text">
              This order is in a terminal state ({order.status}).
            </p>
          ) : (
            <div className="action-row">
              {actions.map((action) => (
                <button
                  key={action.nextStatus}
                  type="button"
                  disabled={submitting}
                  className={
                    action.tone === "danger"
                      ? "btn btn-danger"
                      : "btn btn-primary"
                  }
                  onClick={() => handleStatusChange(action.nextStatus)}
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
