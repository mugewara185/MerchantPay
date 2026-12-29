import { connection } from "next/server";

import { getPublicCheckout } from "@/modules/payments/payment.controller";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  await connection();
  const { token } = await params;
  return getPublicCheckout(token);
}
