import { connection } from "next/server";

import { getPaymentById } from "@/modules/payments/payment.controller";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paymentId: string }> },
) {
  await connection();
  const { paymentId } = await params;
  return getPaymentById(paymentId);
}
