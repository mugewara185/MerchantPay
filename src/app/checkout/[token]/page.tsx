import { Suspense } from "react";
import { connection } from "next/server";

import { AppError } from "@/lib/api/errors";
import { formatSgdFromCents } from "@/lib/money/sgd";
import { checkoutTokenParamSchema } from "@/modules/payments/payment.schema";
import { getPublicCheckoutByToken } from "@/modules/payments/payment.service";

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "Awaiting Payment",
  PAID: "Paid",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
  REFUNDED: "Refunded",
};

function CheckoutShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="checkout-page">
      <div className="checkout-card">{children}</div>
    </main>
  );
}

function CheckoutUnavailable({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <CheckoutShell>
      <p className="eyebrow">MerchantPay · Hosted Checkout</p>
      <h1 className="checkout-title">{title}</h1>
      <p className="muted-text">{message}</p>
      <div className="checkout-notice">
        Please contact the merchant if you need a new payment link for your
        order.
      </div>
    </CheckoutShell>
  );
}

async function CheckoutContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;

  const parsed = checkoutTokenParamSchema.safeParse({ token });
  if (!parsed.success) {
    return (
      <CheckoutUnavailable
        title="Invalid Payment Link"
        message="This checkout link is malformed or incomplete."
      />
    );
  }

  let checkout;
  try {
    checkout = await getPublicCheckoutByToken(parsed.data.token);
  } catch (error) {
    const message =
      error instanceof AppError
        ? error.message
        : "Unable to load this payment link right now.";
    return (
      <CheckoutUnavailable
        title="Payment Link Unavailable"
        message={message}
      />
    );
  }

  const statusLabel =
    PAYMENT_STATUS_LABEL[checkout.paymentStatus] ?? checkout.paymentStatus;

  return (
    <CheckoutShell>
      {checkout.simulated && (
        <div className="checkout-sim-banner" role="note">
          <strong>Simulated MerchantPay POC Checkout</strong>
          <span>
            Demonstration only. No real PayNow QR or bank transfer is processed
            on this page.
          </span>
        </div>
      )}

      <header className="checkout-header">
        <div>
          <p className="eyebrow">MerchantPay · {checkout.currency}</p>
          <h1 className="checkout-title">{checkout.merchantDisplayName}</h1>
          <p className="muted-text small-text">
            Order Reference:{" "}
            <strong className="mono-ref">{checkout.orderReference}</strong>
          </p>
        </div>
        <span
          className={
            checkout.paymentStatus === "PAID"
              ? "badge badge-completed"
              : "badge badge-awaiting"
          }
        >
          {statusLabel}
        </span>
      </header>

      <section className="checkout-total-box" aria-label="Amount due">
        <span className="detail-label">Total Amount</span>
        <strong className="checkout-amount">
          {formatSgdFromCents(checkout.totalAmountCents)}
        </strong>
        <span className="muted-text small-text">
          Method: {checkout.paymentMethod} ·{" "}
          {checkout.expiresAt
            ? `Expires ${new Date(checkout.expiresAt).toLocaleString("en-SG")}`
            : "No expiry set"}
        </span>
      </section>

      <section aria-label="Order items" className="stack-sm">
        <h2 className="checkout-section-title">Order Summary</h2>
        <ul className="checkout-items">
          {checkout.items.map((item, idx) => (
            <li key={`${item.itemName}-${idx}`} className="checkout-item-row">
              <div>
                <div className="checkout-item-name">{item.itemName}</div>
                <div className="muted-text small-text">
                  {item.quantity} × {formatSgdFromCents(item.unitPriceCents)}
                </div>
              </div>
              <strong className="mono-ref">
                {formatSgdFromCents(item.lineTotalCents)}
              </strong>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Simulated payment journey" className="checkout-journey">
        <h2 className="checkout-section-title">Payment Journey (Demo)</h2>
        <ol className="journey-steps">
          <li className="journey-step journey-step-done">
            Order {checkout.orderReference} confirmed by merchant
          </li>
          <li className="journey-step journey-step-active">
            Hosted payment link generated ({statusLabel})
          </li>
          <li className="journey-step">
            Verified payment confirmation &amp; reconciliation (upcoming in M4)
          </li>
        </ol>
      </section>
    </CheckoutShell>
  );
}

export default function CheckoutPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <CheckoutShell>
          <p className="muted-text">Loading checkout details...</p>
        </CheckoutShell>
      }
    >
      <CheckoutContent params={params} />
    </Suspense>
  );
}
