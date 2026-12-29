import {
  healthResponseSchema,
  type HealthResponse,
} from "@/modules/health/health.schema";
import { getHealthStatus } from "@/modules/health/health.service";

function degradedHealthResponse(): HealthResponse {
  return {
    status: "degraded",
    service: "merchantpay",
    timestamp: new Date().toISOString(),
    checks: {
      database: "disconnected",
    },
  };
}

export async function getHealth(): Promise<Response> {
  try {
    const payload = healthResponseSchema.parse(await getHealthStatus());
    return Response.json(payload, { status: 200 });
  } catch {
    return Response.json(degradedHealthResponse(), { status: 200 });
  }
}
