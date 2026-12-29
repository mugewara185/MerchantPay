import { connection } from "next/server";

import {
  getOrderById,
  patchOrder,
} from "@/modules/orders/order.controller";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await params;
  return getOrderById(id);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return patchOrder(request, id);
}
