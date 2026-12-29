import type { z } from "zod";

import { ValidationError } from "@/lib/api/errors";
import type { PaginationMeta } from "@/lib/validation/common";

export function ok<T>(data: T, status = 200): Response {
  return Response.json({ data }, { status });
}

export function created<T>(data: T): Response {
  return Response.json({ data }, { status: 201 });
}

export function paginated<T>(items: T[], pagination: PaginationMeta): Response {
  return Response.json({ data: items, pagination }, { status: 200 });
}

export async function parseJsonBody<T extends z.ZodTypeAny>(
  request: Request,
  schema: T,
): Promise<z.infer<T>> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    throw new ValidationError("Invalid JSON request body");
  }

  return schema.parse(rawBody);
}

export function parseSearchParams<T extends z.ZodTypeAny>(
  url: string | URL,
  schema: T,
): z.infer<T> {
  const parsedUrl = typeof url === "string" ? new URL(url) : url;
  const rawParams = Object.fromEntries(parsedUrl.searchParams.entries());
  return schema.parse(rawParams);
}
