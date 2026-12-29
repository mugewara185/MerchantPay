"use client";

import { useState } from "react";

import { createOrder } from "@/components/dashboard/api-client";
import type { Customer, Order } from "@/components/dashboard/types";
import { formatSgdFromCents } from "@/lib/money/sgd";

interface LineItemDraft {
  itemName: string;
  quantity: string;
  unitPriceDollars: string;
}

interface CreateOrderFormProps {
  customers: Customer[];
  onOrderCreated: (order: Order) => void;
  onGoToCustomers: () => void;
}

function parseCents(dollarsText: string): number {
  const parsed = Number(dollarsText);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return Math.round(parsed * 100);
}

function parseQuantity(qtyText: string): number {
  const parsed = Number.parseInt(qtyText, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return parsed;
}

export function CreateOrderForm({
  customers,
  onOrderCreated,
  onGoToCustomers,
}: CreateOrderFormProps) {
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [status, setStatus] = useState<"DRAFT" | "CONFIRMED">("CONFIRMED");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<LineItemDraft[]>([
    { itemName: "", quantity: "1", unitPriceDollars: "18.00" },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveCustomerId = customerId || customers[0]?.id || "";

  const estimatedTotalCents = items.reduce((sum, item) => {
    const qty = parseQuantity(item.quantity);
    const unitCents = parseCents(item.unitPriceDollars);
    return sum + qty * unitCents;
  }, 0);

  function addLineItem() {
    setItems((prev) => [
      ...prev,
      { itemName: "", quantity: "1", unitPriceDollars: "0.00" },
    ]);
  }

  function removeLineItem(index: number) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  function updateLineItem(
    index: number,
    field: keyof LineItemDraft,
    value: string,
  ) {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!effectiveCustomerId) {
      setError("Please select or create a customer first.");
      return;
    }

    const preparedItems = items.map((item) => ({
      itemName: item.itemName.trim(),
      quantity: parseQuantity(item.quantity),
      unitPriceCents: parseCents(item.unitPriceDollars),
    }));

    if (preparedItems.some((item) => item.itemName.length === 0)) {
      setError("Every order item must have a name.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const created = await createOrder({
        customerId: effectiveCustomerId,
        items: preparedItems,
        status,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });

      setNotes("");
      setItems([{ itemName: "", quantity: "1", unitPriceDollars: "18.00" }]);
      onOrderCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create order");
    } finally {
      setSubmitting(false);
    }
  }

  if (customers.length === 0) {
    return (
      <section className="panel">
        <h2>Create Bakery Order</h2>
        <p className="muted-text">
          Add at least one customer before creating an order.
        </p>
        <div className="action-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGoToCustomers}
          >
            Go to Customers
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Create Bakery Order</h2>
          <p className="muted-text">
            Enter items and unit prices in SGD. Line totals and order totals are
            calculated on the server.
          </p>
        </div>
      </div>

      {error && <p className="alert alert-error">{error}</p>}

      <form onSubmit={handleSubmit} className="stack-lg">
        <div className="form-grid-2">
          <div className="field">
            <label htmlFor="order-customer" className="field-label">
              Customer
            </label>
            <select
              id="order-customer"
              className="input"
              value={effectiveCustomerId}
              onChange={(e) => setCustomerId(e.target.value)}
              required
            >
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} ({customer.mobileNumber})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="order-initial-status" className="field-label">
              Initial Status
            </label>
            <select
              id="order-initial-status"
              className="input"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "DRAFT" | "CONFIRMED")
              }
            >
              <option value="DRAFT">Draft</option>
              <option value="CONFIRMED">Confirmed</option>
            </select>
          </div>
        </div>

        <div className="stack-sm">
          <div className="panel-header">
            <span className="field-label">Order Items</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={addLineItem}
            >
              + Add Item
            </button>
          </div>

          {items.map((item, idx) => {
            const linePreview =
              parseQuantity(item.quantity) * parseCents(item.unitPriceDollars);
            return (
              <div key={idx} className="item-row">
                <div className="field item-name-field">
                  <label className="sr-only" htmlFor={`item-name-${idx}`}>
                    Item name
                  </label>
                  <input
                    id={`item-name-${idx}`}
                    type="text"
                    className="input"
                    placeholder="e.g. Pandan Chiffon Cake (6-inch)"
                    value={item.itemName}
                    onChange={(e) =>
                      updateLineItem(idx, "itemName", e.target.value)
                    }
                    required
                  />
                </div>
                <div className="field item-qty-field">
                  <label className="sr-only" htmlFor={`item-qty-${idx}`}>
                    Quantity
                  </label>
                  <input
                    id={`item-qty-${idx}`}
                    type="number"
                    min={1}
                    max={1000}
                    step={1}
                    className="input"
                    value={item.quantity}
                    onChange={(e) =>
                      updateLineItem(idx, "quantity", e.target.value)
                    }
                    required
                  />
                </div>
                <div className="field item-price-field">
                  <label className="sr-only" htmlFor={`item-price-${idx}`}>
                    Unit price (SGD)
                  </label>
                  <input
                    id={`item-price-${idx}`}
                    type="number"
                    min={0}
                    step="0.01"
                    className="input"
                    value={item.unitPriceDollars}
                    onChange={(e) =>
                      updateLineItem(idx, "unitPriceDollars", e.target.value)
                    }
                    required
                  />
                </div>
                <div className="item-line-total">
                  {formatSgdFromCents(linePreview)}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => removeLineItem(idx)}
                  disabled={items.length === 1}
                  aria-label="Remove item"
                >
                  Remove
                </button>
              </div>
            );
          })}
        </div>

        <div className="field">
          <label htmlFor="order-notes" className="field-label">
            Notes (optional)
          </label>
          <input
            id="order-notes"
            type="text"
            className="input"
            placeholder="Pickup date, message on cake, allergies..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
          />
        </div>

        <div className="form-footer">
          <div>
            <span className="muted-text">Estimated Total: </span>
            <strong className="total-preview">
              {formatSgdFromCents(estimatedTotalCents)}
            </strong>
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting ? "Creating..." : "Create Order"}
          </button>
        </div>
      </form>
    </section>
  );
}
