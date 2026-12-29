#!/usr/bin/env node

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run local webhook simulation in production.");
  process.exit(1);
}

function loadDotEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    return;
  }
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadDotEnvLocal();

const BASE_URL = (
  process.env.SIMULATION_BASE_URL ||
  process.env.APP_BASE_URL ||
  "http://127.0.0.1:3000"
).replace(/\/+$/, "");

const WEBHOOK_SALT = process.env.HITPAY_WEBHOOK_SALT;
if (!WEBHOOK_SALT) {
  console.error("HITPAY_WEBHOOK_SALT must be set in environment or .env.local");
  process.exit(1);
}

function signPayload(rawBody, salt) {
  return crypto.createHmac("sha256", salt).update(rawBody, "utf8").digest("hex");
}

async function apiJson(urlPath, init = {}) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function sendSignedWebhook(payload, { eventType = "completed", signatureOverride } = {}) {
  const rawBody = JSON.stringify(payload);
  const signature = signatureOverride ?? signPayload(rawBody, WEBHOOK_SALT);

  const res = await fetch(
    `${BASE_URL}/api/v1/webhooks/merchantPayPaymentCompletedWebHook`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Hitpay-Signature": signature,
        "Hitpay-Event-Object": "payment_request",
        "Hitpay-Event-Type": eventType,
      },
      body: rawBody,
    },
  );
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function createTestOrderWithPayment(tag) {
  const customerRes = await apiJson("/api/v1/customers", {
    method: "POST",
    body: JSON.stringify({
      name: `Sim Bakery Customer ${tag}`,
      mobileNumber: "+6591234567",
    }),
  });
  assert.equal(customerRes.status, 201, "Expected 201 creating customer");
  const customerId = customerRes.body.data.id;

  const orderRes = await apiJson("/api/v1/orders", {
    method: "POST",
    body: JSON.stringify({
      customerId,
      status: "CONFIRMED",
      items: [
        {
          itemName: "Pandan Chiffon Cake (Sim)",
          quantity: 1,
          unitPriceCents: 1800,
        },
      ],
      notes: `Local HitPay simulation ${tag}`,
    }),
  });
  assert.equal(orderRes.status, 201, "Expected 201 creating order");
  const order = orderRes.body.data;

  const awaitingRes = await apiJson(`/api/v1/orders/${order.id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "AWAITING_PAYMENT" }),
  });
  assert.equal(awaitingRes.status, 200, "Expected 200 transitioning order to AWAITING_PAYMENT");

  const paymentRes = await apiJson(`/api/v1/orders/${order.id}/payments`, {
    method: "POST",
    body: JSON.stringify({ paymentMethod: "PAYNOW" }),
  });
  assert.equal(paymentRes.status, 201, "Expected 201 creating HitPay payment");
  const payment = paymentRes.body.data;

  assert.equal(payment.provider, "hitpay", "Expected provider to be hitpay");
  assert.ok(payment.providerReference, "Expected HitPay providerReference");
  assert.ok(
    payment.paymentUrl && payment.paymentUrl.startsWith("https://"),
    "Expected hosted HitPay checkout URL",
  );

  const fetchedPayment = await apiJson(`/api/v1/payments/${payment.id}`);
  assert.equal(fetchedPayment.status, 200);
  assert.equal(fetchedPayment.body.data.status, "PENDING");

  return { order, payment };
}

async function main() {
  const runId = Date.now();
  console.log(`Running HitPay local E2E simulation against ${BASE_URL}...`);

  // 1-5: Create order + HitPay sandbox payment request + confirm PENDING
  const { order, payment } = await createTestOrderWithPayment(runId);
  console.log(
    `1. Created order ${order.orderReference} and HitPay request ${payment.providerReference}`,
  );
  console.log(`   Hosted checkout URL: ${payment.paymentUrl}`);

  const baseCompletedPayload = {
    id: payment.providerReference,
    amount: "18.00",
    currency: "SGD",
    status: "completed",
    reference_number: order.orderReference,
    updated_at: new Date().toISOString(),
    payments: [
      {
        id: `sim_pay_${runId}`,
        status: "succeeded",
        amount: "18.00",
        currency: "sgd",
        payment_type: "paynow_online",
        updated_at: new Date().toISOString(),
      },
    ],
  };

  // 14: Invalid signature
  const invalidSigRes = await sendSignedWebhook(baseCompletedPayload, {
    signatureOverride: "0".repeat(64),
  });
  assert.equal(invalidSigRes.status, 401, "Invalid signature must return 401");
  console.log("2. Invalid signature rejected (401)");

  // 15: Wrong amount
  const wrongAmountRes = await sendSignedWebhook({
    ...baseCompletedPayload,
    amount: "99.00",
  });
  assert.equal(wrongAmountRes.status, 409, "Wrong amount must return 409");
  console.log("3. Wrong amount rejected (409)");

  // 16: Wrong reference_number
  const wrongRefRes = await sendSignedWebhook({
    ...baseCompletedPayload,
    reference_number: "BK0000-WRONG",
  });
  assert.equal(wrongRefRes.status, 409, "Wrong reference_number must return 409");
  console.log("4. Wrong reference_number rejected (409)");

  // 17: Unrelated payment request ID
  const unknownIdRes = await sendSignedWebhook({
    ...baseCompletedPayload,
    id: "00000000-0000-0000-0000-000000000000",
  });
  assert.equal(unknownIdRes.status, 404, "Unrelated payment request ID must return 404");
  console.log("5. Unrelated payment request ID rejected (404)");

  // 6-12: Valid signed payment_request.completed webhook
  const validRes = await sendSignedWebhook(baseCompletedPayload);
  assert.equal(validRes.status, 200, `Valid webhook failed: ${JSON.stringify(validRes.body)}`);
  assert.equal(validRes.body.data.processed, true);
  assert.equal(validRes.body.data.duplicate, false);
  assert.equal(validRes.body.data.status, "PAID");
  console.log("6. Valid signed webhook processed: Payment -> PAID");

  const paidPayment = await apiJson(`/api/v1/payments/${payment.id}`);
  assert.equal(paidPayment.body.data.status, "PAID");
  const completedOrder = await apiJson(`/api/v1/orders/${order.id}`);
  assert.equal(completedOrder.body.data.status, "COMPLETED");
  console.log("7. Verified Payment is PAID and Order is COMPLETED");

  // 13: Duplicate webhook delivery
  const duplicateRes = await sendSignedWebhook(baseCompletedPayload);
  assert.equal(duplicateRes.status, 200, "Duplicate webhook must return 200");
  assert.equal(duplicateRes.body.data.processed, false);
  assert.equal(duplicateRes.body.data.duplicate, true);
  assert.equal(duplicateRes.body.data.status, "PAID");
  console.log("8. Duplicate webhook safely ignored (200, duplicate: true)");

  // Optional: Failed payment handling
  const failedCase = await createTestOrderWithPayment(`${runId}-fail`);
  const failedWebhookRes = await sendSignedWebhook(
    {
      id: failedCase.payment.providerReference,
      amount: "18.00",
      currency: "SGD",
      status: "failed",
      reference_number: failedCase.order.orderReference,
      updated_at: new Date().toISOString(),
      payments: [
        {
          id: `sim_fail_${runId}`,
          status: "failed",
          amount: "18.00",
          currency: "sgd",
        },
      ],
    },
    { eventType: "failed" },
  );
  assert.equal(failedWebhookRes.status, 200);
  assert.equal(failedWebhookRes.body.data.status, "FAILED");
  const failedOrderCheck = await apiJson(`/api/v1/orders/${failedCase.order.id}`);
  assert.equal(failedOrderCheck.body.data.status, "AWAITING_PAYMENT");
  console.log("9. Failed payment webhook processed: Payment -> FAILED, Order remains AWAITING_PAYMENT");

  console.log("\nALL HITPAY LOCAL SIMULATION CHECKS PASSED.");
}

main().catch((err) => {
  console.error("Simulation failed:", err);
  process.exit(1);
});
