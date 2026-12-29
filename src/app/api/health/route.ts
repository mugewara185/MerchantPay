import { connection } from "next/server";

import { getHealth } from "@/modules/health/health.controller";

export async function GET() {
  await connection();
  return getHealth();
}
