import { connection } from "next/server";

import {
  getCustomers,
  postCustomer,
} from "@/modules/customers/customer.controller";

export async function GET(request: Request) {
  await connection();
  return getCustomers(request);
}

export async function POST(request: Request) {
  return postCustomer(request);
}
