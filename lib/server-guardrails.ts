import { createHash } from "node:crypto";

/**
 * Minimal paid-request guardrails for the Monte Alegre demo page —
 * same shape as the Boley call page's lib/server-guardrails.ts:
 * same-origin enforcement plus a per-caller in-memory rate limit on
 * the routes that touch Stripe.
 */

type RateLimitEntry = { count: number; resetAt: number };

type GuardOptions = { scope: string; limit: number; windowMs: number };

const rateLimits = new Map<string, RateLimitEntry>();

function callerKey(request: Request) {
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",", 1)[0]
    .trim();
  const candidate = forwarded || request.headers.get("x-real-ip") || "local";
  return createHash("sha256").update(candidate).digest("hex").slice(0, 20);
}

function sameOrigin(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).origin === requestUrl.origin;
    } catch {
      return false;
    }
  }
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export function guardPaidRequest(
  request: Request,
  options: GuardOptions
): Response | null {
  if (!sameOrigin(request)) {
    return Response.json({ error: "Forbidden." }, { status: 403 });
  }
  const now = Date.now();
  if (rateLimits.size >= 1_000) {
    for (const [storedKey, entry] of rateLimits) {
      if (entry.resetAt <= now) rateLimits.delete(storedKey);
    }
  }
  const key = `${options.scope}:${callerKey(request)}`;
  const existing = rateLimits.get(key);
  if (!existing || existing.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + options.windowMs });
    return null;
  }
  if (existing.count >= options.limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return Response.json(
      { error: "Too many requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
    );
  }
  existing.count += 1;
  return null;
}

export function requestTimeoutSignal(milliseconds: number) {
  return AbortSignal.timeout(milliseconds);
}

export function safeErrorType(error: unknown) {
  return error instanceof Error ? error.constructor.name : typeof error;
}
