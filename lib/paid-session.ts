import { createHmac } from "node:crypto";
// @ts-expect-error Explicit extension supports the Node type-stripping tests.
import { requestTimeoutSignal } from "./server-guardrails.ts";
import {
  LANDSCAPING_DEMO_CALLER_PREFIX,
  LANDSCAPING_DEMO_ROOM_PREFIX,
} from "./landscaping-demo-call";

// Server-side paid-session gate for the Monte Alegre demo call —
// the Boley call's lib/paid-session.ts pattern, adapted:
// the page returns from Stripe Checkout with a session id; the token
// route re-verifies it against Stripe (never trusting the browser)
// and claims it single-use via session metadata before any agent
// dispatch happens. A failed start must not burn the $5.99: the claim
// records its time, and the room / call / participant identifiers are
// derived deterministically from the checkout session (HMAC, server
// secret as key), so a retry inside the call window rejoins the SAME
// room with no second dispatch, a confirmed dispatch rejection removes
// the claim so the payment survives, and an ambiguous failure keeps
// the claim for a same-room rejoin. Sessions are pinned to this demo
// by the monte_purpose metadata written at checkout, so a checkout
// session from any other page (even at the same $5.99) cannot start
// this call.

export const DEMO_CALL_PRICE_CENTS = 599;
export const DEMO_PURPOSE = "monte-alegre-demo-call";

// Fixed at claim time. Worst bounded happy path from claim: dispatch
// 8s + room/agent join 15s + readiness 60s, then the 15-minute call
// = about 16m23s, so 17 minutes never cuts a normal call short and
// a rejoin can never stretch one payment past it.
export const PAID_CALL_WINDOW_MS = 17 * 60_000;
const CLAIM_VERSION = "1";
const STRIPE_TIMEOUT_MS = 10_000;

export type PaidCallIdentifiers = {
  callId: string;
  roomName: string;
  participantIdentity: string;
};

export type PaidClaim = {
  sessionId: string;
  language: "en" | "es" | null;
  claimedAtIso: string;
  callEndsAt: number;
  identifiers: PaidCallIdentifiers;
  /** True when this session was already claimed inside its window. */
  rejoin: boolean;
};

type PaidSessionGate =
  | ({ ok: true } & PaidClaim)
  | { ok: false; status: number; errorCode: string; error: string };

export type PaidSessionDeps = {
  fetchFn?: typeof fetch;
  now?: () => number;
  stripeSecretKey?: string;
};

function derivedUuid(secret: string, label: string, sessionId: string): string {
  const bytes = createHmac("sha256", secret)
    .update(`monte-alegre-paid-call-v1\n${label}\n${sessionId}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function paidCallIdentifiers(
  secret: string,
  sessionId: string
): PaidCallIdentifiers {
  const callId = derivedUuid(secret, "call", sessionId);
  return {
    callId,
    roomName: `${LANDSCAPING_DEMO_ROOM_PREFIX}${callId}`,
    // Same identity on rejoin: a shared link cannot put two callers
    // in the room at once (LiveKit replaces the older same-identity
    // participant).
    participantIdentity: `${LANDSCAPING_DEMO_CALLER_PREFIX}${callId}`,
  };
}

export type PaidClaimState =
  | { state: "unclaimed" }
  | { state: "rejoinable"; claimedAtIso: string; callEndsAt: number }
  | { state: "used" };

/** Claim state from checkout-session metadata alone. */
export function paidSessionClaimState(
  metadata: unknown,
  now = Date.now()
): PaidClaimState {
  const stored =
    metadata && typeof metadata === "object"
      ? (metadata as Record<string, unknown>)
      : {};
  if (stored.monte_claimed !== "1") return { state: "unclaimed" };
  const claimedAtIso =
    typeof stored.monte_claimed_at === "string" ? stored.monte_claimed_at : "";
  const claimedAt = Date.parse(claimedAtIso);
  // Malformed times and expired windows are used: their room cannot
  // be rejoined and no new call is owed here.
  if (
    stored.monte_claim_version !== CLAIM_VERSION ||
    !Number.isFinite(claimedAt) ||
    claimedAt - now > 60_000 ||
    now >= claimedAt + PAID_CALL_WINDOW_MS
  ) {
    return { state: "used" };
  }
  return {
    state: "rejoinable",
    claimedAtIso,
    callEndsAt: claimedAt + PAID_CALL_WINDOW_MS,
  };
}

function stripeHeaders(secret: string) {
  return { Authorization: ["Bearer", secret].join(" ") };
}

async function postSessionMetadata(
  fetchFn: typeof fetch,
  secret: string,
  sessionId: string,
  fields: Record<string, string>
): Promise<boolean> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    params.append(`metadata[${key}]`, value);
  }
  const response = await fetchFn(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "POST",
      headers: {
        ...stripeHeaders(secret),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      signal: requestTimeoutSignal(STRIPE_TIMEOUT_MS),
    }
  );
  return response.ok;
}

export async function verifyAndClaimPaidSession(
  sessionId: unknown,
  deps: PaidSessionDeps = {}
): Promise<PaidSessionGate> {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? Date.now;
  const stripeSecretKey = deps.stripeSecretKey ?? process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) {
    return {
      ok: false,
      status: 500,
      errorCode: "stripe_not_configured",
      error: "Payments are not configured.",
    };
  }
  if (typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
    return {
      ok: false,
      status: 402,
      errorCode: "payment_required",
      error: "A completed payment is required before the call can start.",
    };
  }
  let session: Record<string, unknown>;
  try {
    const response = await fetchFn(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        headers: stripeHeaders(stripeSecretKey),
        cache: "no-store",
        signal: requestTimeoutSignal(STRIPE_TIMEOUT_MS),
      }
    );
    session = await response.json();
    if (!response.ok) {
      return {
        ok: false,
        status: 402,
        errorCode: "payment_not_verified",
        error: "Payment could not be verified.",
      };
    }
  } catch {
    return {
      ok: false,
      status: 502,
      errorCode: "payment_verification_failed",
      error: "Payment verification failed. Please try again.",
    };
  }
  const metadata =
    session.metadata && typeof session.metadata === "object"
      ? (session.metadata as Record<string, unknown>)
      : {};
  if (
    session.payment_status !== "paid" ||
    session.status !== "complete" ||
    session.currency !== "usd" ||
    session.amount_total !== DEMO_CALL_PRICE_CENTS ||
    metadata.monte_purpose !== DEMO_PURPOSE
  ) {
    return {
      ok: false,
      status: 402,
      errorCode: "payment_not_complete",
      error: "Payment is not complete.",
    };
  }
  const language =
    metadata.monte_language === "es"
      ? "es"
      : metadata.monte_language === "en"
        ? "en"
        : null;
  const identifiers = paidCallIdentifiers(stripeSecretKey, sessionId);
  const claimState = paidSessionClaimState(metadata, now());
  if (claimState.state === "used") {
    return {
      ok: false,
      status: 409,
      errorCode: "payment_already_used",
      error: "That payment has already been used for a call.",
    };
  }
  if (claimState.state === "rejoinable") {
    return {
      ok: true,
      sessionId,
      language,
      claimedAtIso: claimState.claimedAtIso,
      callEndsAt: claimState.callEndsAt,
      identifiers,
      rejoin: true,
    };
  }
  const claimedAt = now();
  const claimedAtIso = new Date(claimedAt).toISOString();
  try {
    const claimed = await postSessionMetadata(fetchFn, stripeSecretKey, sessionId, {
      monte_claimed: "1",
      monte_claimed_at: claimedAtIso,
      monte_claim_version: CLAIM_VERSION,
    });
    if (!claimed) {
      return {
        ok: false,
        status: 502,
        errorCode: "payment_claim_failed",
        error: "Payment could not be claimed. Please try again.",
      };
    }
  } catch {
    return {
      ok: false,
      status: 502,
      errorCode: "payment_claim_failed",
      error: "Payment could not be claimed. Please try again.",
    };
  }
  return {
    ok: true,
    sessionId,
    language,
    claimedAtIso,
    callEndsAt: claimedAt + PAID_CALL_WINDOW_MS,
    identifiers,
    rejoin: false,
  };
}

/**
 * Remove exactly this claim (empty metadata values unset the keys in
 * Stripe). Re-reads first and touches nothing if the stored claim is
 * no longer the one this attempt wrote.
 */
export async function unclaimPaidSession(
  claim: Pick<PaidClaim, "sessionId" | "claimedAtIso">,
  deps: PaidSessionDeps = {}
): Promise<boolean> {
  const fetchFn = deps.fetchFn ?? fetch;
  const stripeSecretKey = deps.stripeSecretKey ?? process.env.STRIPE_SECRET_KEY;
  if (!stripeSecretKey) return false;
  try {
    const response = await fetchFn(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(claim.sessionId)}`,
      {
        headers: stripeHeaders(stripeSecretKey),
        cache: "no-store",
        signal: requestTimeoutSignal(STRIPE_TIMEOUT_MS),
      }
    );
    if (!response.ok) return false;
    const session = await response.json();
    const metadata =
      session?.metadata && typeof session.metadata === "object"
        ? session.metadata
        : {};
    if (
      metadata.monte_claimed !== "1" ||
      metadata.monte_claim_version !== CLAIM_VERSION ||
      metadata.monte_claimed_at !== claim.claimedAtIso
    ) {
      return false;
    }
    return await postSessionMetadata(fetchFn, stripeSecretKey, claim.sessionId, {
      monte_claimed: "",
      monte_claimed_at: "",
      monte_claim_version: "",
    });
  } catch {
    return false;
  }
}

// A dispatch failure is CONFIRMED only when the provider answered and
// refused the request. Our own timeout, a transport error, a 5xx, or
// deadline/aborted/unknown/internal/unavailable are ambiguous: the
// dispatch may have been created, so the claim must stay and no second
// dispatch may be made. already_exists is ambiguous for the same reason.
const CONFIRMED_DISPATCH_CODES = new Set([
  "invalid_argument",
  "unauthenticated",
  "permission_denied",
  "not_found",
  "failed_precondition",
  "resource_exhausted",
  "unimplemented",
]);
const CONFIRMED_DISPATCH_STATUSES = new Set([400, 401, 403, 404, 412, 422, 429]);

export function isConfirmedDispatchFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  if (typeof candidate.code === "string" && candidate.code) {
    return CONFIRMED_DISPATCH_CODES.has(candidate.code.toLowerCase());
  }
  const status = Number.isInteger(candidate.statusCode)
    ? Number(candidate.statusCode)
    : Number.isInteger(candidate.status)
      ? Number(candidate.status)
      : null;
  return status !== null && CONFIRMED_DISPATCH_STATUSES.has(status);
}

export type PaidDispatchOutcome =
  | { ok: true; dispatchId: string | null; rejoin: boolean }
  | { ok: false; confirmed: boolean; unclaimed: boolean; error: unknown };

/**
 * The one dispatch a paid claim ever gets. A rejoin dispatches
 * nothing; a confirmed rejection unclaims so the payment survives;
 * an ambiguous failure keeps the claim for a same-room rejoin.
 */
export async function dispatchPaidClaim(input: {
  claim: PaidClaim;
  createDispatch: () => Promise<{ id: string }>;
  unclaim: () => Promise<boolean>;
}): Promise<PaidDispatchOutcome> {
  if (input.claim.rejoin) return { ok: true, dispatchId: null, rejoin: true };
  try {
    const dispatch = await input.createDispatch();
    return { ok: true, dispatchId: dispatch.id, rejoin: false };
  } catch (error) {
    const confirmed = isConfirmedDispatchFailure(error);
    const unclaimed = confirmed ? await input.unclaim().catch(() => false) : false;
    return { ok: false, confirmed, unclaimed, error };
  }
}
