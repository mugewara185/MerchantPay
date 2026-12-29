import { getDatabaseConnectivity } from "@/lib/db/mongoose";

import type { HealthResponse } from "@/modules/health/health.schema";

export async function getHealthStatus(): Promise<HealthResponse> {
  const database = await getDatabaseConnectivity();

  return {
    status: database === "connected" ? "ok" : "degraded",
    service: "merchantpay",
    timestamp: new Date().toISOString(),
    checks: {
      database,
    },
  };
}
