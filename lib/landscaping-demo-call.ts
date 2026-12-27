import { createHash } from "node:crypto";

/**
 * Landscaping DEMO call — server constants (Naydu's OWN demo, Dec 26, 2026).
 *
 * MONTE ALEGRE LANDSCAPING AND HARDSCAPING (DEMO). The page fails closed
 * while LANDSCAPING_DEMO_PAUSED is anything but exactly "0" — calls open
 * only on Naydu's go. Pinned to the same LiveKit sandbox project as her
 * other demo calls; dispatches the "landscaping-demo-agent" worker.
 */

export const SANDBOX_LIVEKIT_HOST = "boley-test-sandbox-pwvvxvlq.livekit.cloud";
export const LANDSCAPING_DEMO_AGENT_NAME = "landscaping-demo-agent";
export const LANDSCAPING_DEMO_SANDBOX_DEPLOYMENT = "landscaping-demo-sandbox";
export const LANDSCAPING_DEMO_ROOM_PREFIX = "landscaping-demo-";
export const LANDSCAPING_DEMO_CALLER_PREFIX = "landscaping-demo-caller-";
export const BUSINESS_DISPLAY =
  "MONTE ALEGRE LANDSCAPING AND HARDSCAPING (DEMO)";

export function landscapingDemoPaused(): boolean {
  return process.env.LANDSCAPING_DEMO_PAUSED !== "0";
}

export function safeErrorType(error: unknown): string {
  if (error instanceof Error) return error.name || "Error";
  return typeof error;
}

export function attemptFingerprint(attemptId: string): string {
  if (!attemptId) return "unavailable";
  return createHash("sha256").update(attemptId).digest("hex").slice(0, 12);
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
