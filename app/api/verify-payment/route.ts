import {
  guardPaidRequest,
  requestTimeoutSignal,
  safeErrorType,
} from "@/lib/server-guardrails";
import {
  DEMO_CALL_PRICE_CENTS,
  DEMO_PURPOSE,
  paidSessionClaimState,
} from "@/lib/paid-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Read-only payment check for the page after the Stripe return —
 * the Boley call's verify-payment pattern. Confirms the session
 * against Stripe (paid, complete, USD, exactly $5.99, and created
 * for THIS demo) and reports the stored language and claim state.
 * It claims nothing; the token route re-verifies everything and
 * claims before minting anything.
 */
export async function GET(request: Request) {
  const guarded = guardPaidRequest(request, {
    scope: "stripe-verification",
    limit: 20,
    windowMs: 60_000,
  });
  if (guarded) return guarded;

  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

    if (!stripeSecretKey) {
      return Response.json(
        { paid: false, error: "Stripe is not configured." },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id");

    if (!sessionId || !sessionId.startsWith("cs_")) {
      return Response.json(
        { paid: false, error: "Invalid Checkout Session." },
        { status: 400 }
      );
    }

    const stripeResponse = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        headers: {
          Authorization: ["Bearer", stripeSecretKey].join(" "),
        },
        cache: "no-store",
        signal: requestTimeoutSignal(10_000),
      }
    );

    const session = await stripeResponse.json();

    if (!stripeResponse.ok) {
      console.error("Monte Alegre Stripe verification rejected", {
        status: stripeResponse.status,
      });

      return Response.json(
        { paid: false, error: "Payment could not be verified." },
        { status: 400 }
      );
    }

    const metadata =
      session.metadata && typeof session.metadata === "object"
        ? session.metadata
        : {};

    const paid =
      session.payment_status === "paid" &&
      session.status === "complete" &&
      session.currency === "usd" &&
      session.amount_total === DEMO_CALL_PRICE_CENTS &&
      metadata.monte_purpose === DEMO_PURPOSE;

    if (!paid) {
      return Response.json(
        { paid: false, error: "Payment is not complete." },
        { status: 402 }
      );
    }

    const claim = paidSessionClaimState(metadata);
    return Response.json({
      paid: true,
      language: metadata.monte_language === "es" ? "es" : "en",
      claimed: claim.state !== "unclaimed",
      claimState: claim.state,
      callEndsAt: claim.state === "rejoinable" ? claim.callEndsAt : null,
    });
  } catch (error) {
    console.error("Monte Alegre payment verification failed", {
      errorType: safeErrorType(error),
    });

    return Response.json(
      { paid: false, error: "Payment verification failed." },
      { status: 500 }
    );
  }
}
