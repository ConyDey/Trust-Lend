import { randomUUID } from "node:crypto";
import { createLogger } from "./logger";

const log = createLogger("audit-client");

export interface AuditEventInput {
  service: string;
  action: string; // e.g. "user.registered"
  actorId: string | null;
  correlationId: string;
  payload?: Record<string, unknown>; // ids and statuses only
}

/**
 * Sends one event to review-audit. Retries 3 times (databases on free tiers wake up slowly).
 * Never throws: a failed audit call is logged, and returns false.
 */
export async function emitAuditEvent(input: AuditEventInput): Promise<boolean> {
  const url = `${process.env.REVIEW_AUDIT_URL ?? "http://localhost:4005"}/audit/events`;
  const body = JSON.stringify({
    eventId: randomUUID(),
    service: input.service,
    action: input.action,
    actorId: input.actorId,
    correlationId: input.correlationId,
    occurredAt: new Date().toISOString(),
    payload: input.payload ?? {},
  });

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Service-Key": process.env.AUDIT_SERVICE_KEY ?? "",
          "X-Correlation-Id": input.correlationId,
        },
        body,
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) return true;
      log.warn("audit rejected", { status: res.status, attempt });
      if (res.status >= 400 && res.status < 500) return false; // retrying will not help
    } catch (e) {
      log.warn("audit call failed", { attempt, error: String(e) });
    }
    await new Promise((r) => setTimeout(r, 500 * attempt));
  }
  return false;
}