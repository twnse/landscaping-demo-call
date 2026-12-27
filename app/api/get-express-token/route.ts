import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { AccessToken, AgentDispatchClient } from "livekit-server-sdk";
import {
  LANDSCAPING_DEMO_AGENT_NAME,
  LANDSCAPING_DEMO_CALLER_PREFIX,
  LANDSCAPING_DEMO_ROOM_PREFIX,
  LANDSCAPING_DEMO_SANDBOX_DEPLOYMENT,
  SANDBOX_LIVEKIT_HOST,
  attemptFingerprint,
  landscapingDemoPaused,
  safeErrorType,
  withTimeout,
} from "@/lib/landscaping-demo-call";

/**
 * Landscaping DEMO token route — MONTE ALEGRE LANDSCAPING AND HARDSCAPING.
 *
 * Calls are PAUSED: unless LANDSCAPING_DEMO_PAUSED is exactly "0" the route
 * fails closed (503) before any token or dispatch exists. GET reports the
 * pause state so the page can show its Coming Soon state.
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
    const language =
      body && typeof body === "object" && (body as { language?: unknown }).language === "es"
        ? "es"
        : "en";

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

    const callId = randomUUID();
    const roomName = `${LANDSCAPING_DEMO_ROOM_PREFIX}${callId}`;
    const identity = `${LANDSCAPING_DEMO_CALLER_PREFIX}${callId}`;

    const dispatchClient = new AgentDispatchClient(
      livekitUrl.replace(/^wss:/, "https:"),
      apiKey,
      apiSecret,
      { requestTimeout: 5 }
    );
    const dispatch = await withTimeout(
      dispatchClient.createDispatch(roomName, LANDSCAPING_DEMO_AGENT_NAME, {
        metadata: JSON.stringify({ language }),
        deployment: LANDSCAPING_DEMO_SANDBOX_DEPLOYMENT,
      }),
      DISPATCH_TIMEOUT_MS,
      "LiveKit dispatch timed out"
    );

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
