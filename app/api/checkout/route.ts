import {
  guardPaidRequest,
  requestTimeoutSignal,
  safeErrorType,
} from "@/lib/server-guardrails";
import { DEMO_CALL_PRICE_CENTS, DEMO_PURPOSE } from "@/lib/paid-session";

export const runtime = "nodejs";

/**
 * Monte Alegre demo call checkout — the Boley call's pattern:
 * a Stripe Checkout session for the $5.99 demo test call, created
 * server-side with the price inline (no separate Stripe product).
 * The chosen language travels through Stripe in the session metadata
 * (with the demo purpose marker the token route demands), and the
 * success return carries the session id the page then verifies.
 */
export async function POST(request: Request) {
  const guarded = guardPaidRequest(request, {
    scope: "stripe-checkout",
    limit: 5,
    windowMs: 60_000,
  });
  if (guarded) return guarded;

  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

    if (!stripeSecretKey) {
      return Response.json(
        { error: "Stripe is not configured." },
        { status: 500 }
      );
    }

    let body: unknown = null;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const language =
      body && typeof body === "object" && (body as { language?: unknown }).language === "es"
        ? "es"
        : "en";

    const origin = new URL(request.url).origin;

    const params = new URLSearchParams();

    params.append("mode", "payment");
    params.append("line_items[0][price_data][currency]", "usd");
    params.append(
      "line_items[0][price_data][unit_amount]",
      String(DEMO_CALL_PRICE_CENTS)
    );
    params.append(
      "line_items[0][price_data][product_data][name]",
      language === "es"
        ? "Llamada de prueba demo Monte Alegre — 15 minutos"
        : "Monte Alegre Demo Test Call — 15 Minutes"
    );
    params.append("line_items[0][quantity]", "1");

    params.append(
      "success_url",
      `${origin}/?payment=success&session_id={CHECKOUT_SESSION_ID}`
    );

    params.append("cancel_url", `${origin}/?payment=cancelled`);

    params.append("metadata[monte_purpose]", DEMO_PURPOSE);
    params.append("metadata[monte_language]", language);

    const stripeResponse = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          Authorization: ["Bearer", stripeSecretKey].join(" "),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
        signal: requestTimeoutSignal(10_000),
      }
    );

    const checkout = await stripeResponse.json();

    if (!stripeResponse.ok || !checkout.url) {
      console.error("Monte Alegre Stripe checkout rejected", {
        status: stripeResponse.status,
      });

      return Response.json(
        { error: "Checkout could not be created." },
        { status: 500 }
      );
    }

    return Response.json({
      url: checkout.url,
    });
  } catch (error) {
    console.error("Monte Alegre Stripe checkout failed", {
      errorType: safeErrorType(error),
    });

    return Response.json(
      { error: "Checkout could not be started." },
      { status: 500 }
    );
  }
}
