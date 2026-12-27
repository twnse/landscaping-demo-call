import { NextResponse } from "next/server";
import { AccessToken, AgentDispatchClient } from "livekit-server-sdk";
import {
  LANDSCAPING_DEMO_AGENT_NAME,
  LANDSCAPING_DEMO_SANDBOX_DEPLOYMENT,
  SANDBOX_LIVEKIT_HOST,
  attemptFingerprint,
  landscapingDemoPaused,
  safeErrorType,
  withTimeout,
} from "@/lib/landscaping-demo-call";
import {
  dispatchPaidClaim,
  unclaimPaidSession,
  verifyAndClaimPaidSession,
} from "@/lib/paid-session";

/**
 * Landscaping DEMO token route — MONTE ALEGRE LANDSCAPING AND HARDSCAPING.
 *
 * Calls are PAUSED: unless LANDSCAPING_DEMO_PAUSED is exactly "0" the route
 * fails closed (503) before any token or dispatch exists. GET reports the
 * pause state so the page can show its Coming Soon state.
 *
 * Calls are also PAID ($5.99, Dec 27, 2026 — the Boley pattern): after
 * the pause gate, the request must carry a Stripe Checkout session id
 * that verifies against Stripe as paid/complete/USD/$5.99 for this
 * demo and claims single-use; anything else is refused before a token
 * or dispatch exists.
 */

export const dynamic = "force-dynamic";

const DISPATCH_TIMEOUT_MS = 6_000;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function noStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET() {
  return noStore({ paused: landscapingDemoPaused() });
}

export async function POST(request: Request) {
  const attemptIdHeader =
    request.headers.get("x-landscaping-demo-attempt-id") || "";
  const attemptId = UUID.test(attemptIdHeader)
    ? attemptIdHeader
    : "unavailable";
  const attemptRef = attemptFingerprint(attemptId);

  if (landscapingDemoPaused()) {
    return noStore(
      {
        error: "Demo calls are paused.",
        errorCode: "landscaping_demo_paused",
        attemptId,
        attemptRef,
      },
      503
    );
  }

  try {
    const body: unknown = await request.json().catch(() => ({}));
    const bodyRecord =
      body && typeof body === "object"
        ? (body as { language?: unknown; sessionId?: unknown })
        : {};
    const bodyLanguage = bodyRecord.language === "es" ? "es" : "en";

    // Paid gate (the Boley call's pattern): the page must present the
    // Stripe Checkout Session it returned from. It is verified against
    // Stripe and claimed single-use BEFORE any token or dispatch
    // exists — a success URL alone mints nothing.
    const claim = await verifyAndClaimPaidSession(bodyRecord.sessionId);
    if (!claim.ok) {
      return noStore(
        {
          error: claim.error,
          errorCode: claim.errorCode,
          attemptId,
          attemptRef,
        },
        claim.status
      );
    }
    const language = claim.language ?? bodyLanguage;

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const livekitUrl = process.env.LIVEKIT_URL;
    if (!apiKey || !apiSecret || !livekitUrl) {
      return noStore(
        {
          error: "LiveKit server configuration is incomplete.",
          errorCode: "configuration_incomplete",
          attemptId,
          attemptRef,
        },
        500
      );
    }
    const parsedUrl = new URL(livekitUrl);
    if (
      parsedUrl.protocol !== "wss:" ||
      parsedUrl.hostname !== SANDBOX_LIVEKIT_HOST
    ) {
      return noStore(
        {
          error: "The sandbox project configuration is invalid.",
          errorCode: "project_mismatch",
          attemptId,
          attemptRef,
        },
        500
      );
    }

    // Room and participant identity derive from the paid session, so
    // a rejoin inside the claim window lands in the same room and a
    // second dispatch is never made for one payment.
    const { callId, roomName, participantIdentity: identity } =
      claim.identifiers;

    const dispatchClient = new AgentDispatchClient(
      livekitUrl.replace(/^wss:/, "https:"),
      apiKey,
      apiSecret,
      { requestTimeout: 5 }
    );
    const outcome = await dispatchPaidClaim({
      claim,
      createDispatch: () =>
        withTimeout(
          dispatchClient.createDispatch(roomName, LANDSCAPING_DEMO_AGENT_NAME, {
            metadata: JSON.stringify({ language }),
            deployment: LANDSCAPING_DEMO_SANDBOX_DEPLOYMENT,
          }),
          DISPATCH_TIMEOUT_MS,
          "LiveKit dispatch timed out"
        ),
      unclaim: () => unclaimPaidSession(claim),
    });
    if (!outcome.ok) {
      return noStore(
        {
          error: "The demo call could not be started.",
          errorCode: "landscaping_demo_start_failed",
          errorType: safeErrorType(outcome.error),
          attemptId,
          attemptRef,
        },
        503
      );
    }
    const dispatch = outcome.dispatchId ? { id: outcome.dispatchId } : null;

    const token = new AccessToken(apiKey, apiSecret, {
      identity,
      ttl: "15m",
    });
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return noStore({
      serverUrl: livekitUrl,
      participantToken: await token.toJwt(),
      roomName,
      callId,
      dispatchId: dispatch?.id || null,
      callEndsAt: claim.callEndsAt,
      agentName: LANDSCAPING_DEMO_AGENT_NAME,
      deployment: LANDSCAPING_DEMO_SANDBOX_DEPLOYMENT,
      attemptId,
      attemptRef,
    });
  } catch (error) {
    return noStore(
      {
        error: "The demo call could not be started.",
        errorCode: "landscaping_demo_start_failed",
        errorType: safeErrorType(error),
        attemptId,
        attemptRef,
      },
      503
    );
  }
}
