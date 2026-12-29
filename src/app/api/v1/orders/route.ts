import { connection } from "next/server";

import { getOrders, postOrder } from "@/modules/orders/order.controller";

export async function GET(request: Request) {
  await connection();
  return getOrders(request);
}

export async function POST(request: Request) {
  return postOrder(request);
}
