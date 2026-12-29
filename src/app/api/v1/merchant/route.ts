import { connection } from "next/server";

import { getMerchant, putMerchant } from "@/modules/merchants/merchant.controller";

export async function GET() {
  await connection();
  return getMerchant();
}

export async function PUT(request: Request) {
  return putMerchant(request);
}
