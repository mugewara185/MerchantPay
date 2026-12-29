import { connection } from "next/server";

import {
  getOrderPayments,
  postOrderPayment,
} from "@/modules/payments/payment.controller";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await params;
  return getOrderPayments(request, id);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return postOrderPayment(request, id);
}
