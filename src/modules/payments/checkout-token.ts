import crypto from "node:crypto";

export function generateCheckoutToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashCheckoutToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function buildPaymentUrl(appBaseUrl: string, rawToken: string): string {
  const normalizedBase = appBaseUrl.replace(/\/+$/, "");
  return `${normalizedBase}/checkout/${rawToken}`;
}
