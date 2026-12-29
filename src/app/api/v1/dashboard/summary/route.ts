import { connection } from "next/server";

import { getDashboardSummary } from "@/modules/orders/order.controller";

export async function GET() {
  await connection();
  return getDashboardSummary();
}
