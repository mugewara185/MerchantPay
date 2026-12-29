import { connection } from "next/server";

import { getCustomerById } from "@/modules/customers/customer.controller";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await params;
  return getCustomerById(id);
}
