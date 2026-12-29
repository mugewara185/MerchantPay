import mongoose from "mongoose";
import { ZodError } from "zod";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request data", details?: unknown) {
    super(400, "VALIDATION_ERROR", message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(404, "NOT_FOUND", message);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource conflict", details?: unknown) {
    super(409, "CONFLICT", message, details);
  }
}

export class GoneError extends AppError {
  constructor(message = "Resource is no longer available", details?: unknown) {
    super(410, "PAYMENT_LINK_UNAVAILABLE", message, details);
  }
}

export class DatabaseUnavailableError extends AppError {
  constructor(
    message = "Database is currently unavailable. Please try again shortly.",
  ) {
    super(503, "DATABASE_UNAVAILABLE", message);
  }
}

function isMongoConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const connectionErrorNames = new Set([
    "MongoNetworkError",
    "MongoServerSelectionError",
    "MongoTimeoutError",
    "MongooseServerSelectionError",
  ]);

  if (connectionErrorNames.has(error.name)) {
    return true;
  }

  const msg = error.message.toLowerCase();
  return (
    msg.includes("econnrefused") ||
    msg.includes("server selection timed out") ||
    msg.includes("topology was destroyed") ||
    msg.includes("client must be connected")
  );
}

function isMongoDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export function handleApiError(error: unknown): Response {
  if (error instanceof AppError) {
    return Response.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode },
    );
  }

  if (error instanceof ZodError) {
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details: error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof mongoose.Error.CastError) {
    return Response.json(
      {
        error: {
          code: "INVALID_ID",
          message: "Invalid resource identifier",
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Database validation failed",
          details: Object.values(error.errors).map((err) => ({
            path: err.path,
            message: err.message,
          })),
        },
      },
      { status: 400 },
    );
  }

  if (isMongoDuplicateKeyError(error)) {
    return Response.json(
      {
        error: {
          code: "CONFLICT",
          message: "A record with this unique identifier already exists",
        },
      },
      { status: 409 },
    );
  }

  if (isMongoConnectionError(error)) {
    return Response.json(
      {
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "Database is currently unavailable. Please try again shortly.",
        },
      },
      { status: 503 },
    );
  }

  console.error("Unhandled API error:", error);

  return Response.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    },
    { status: 500 },
  );
}
