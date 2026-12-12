import { createHash, timingSafeEqual } from "node:crypto";
import { AppError, correlationMiddleware, errorHandler, notFoundHandler, requireAuth } from "@trustlend/common";
import express from "express";
import { z } from "zod";
import { verifyChain } from "./chain";
import type { AuditRepo } from "./repo";

export interface AppDeps {
  repo: AuditRepo;
  publicKeyPem: string;
  serviceKey: string;
}

const eventSchema = z.strictObject({
  eventId: z.uuid(),
  service: z.enum(["identity", "kyc", "consent", "scoring", "lending", "review-audit", "sim", "web"]),
  action: z.string().regex(/^[a-z]+(\.[a-z_]+)+$/, "action must look like user.registered"),
  actorId: z.uuid().nullish(),
  correlationId: z.string().min(1).max(100),
  occurredAt: z.iso.datetime({ offset: true }),
  payload: z.record(z.string(), z.unknown()).default({}),
});

const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

function sameSecret(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function createApp(deps: AppDeps) {
  const app = express();
  app.use(correlationMiddleware);
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "review-audit" });
  });

  app.post("/audit/events", async (req, res) => {
    const provided = req.header("x-service-key") ?? "";
    if (!deps.serviceKey || !sameSecret(provided, deps.serviceKey)) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid service key");
    }
    const body = eventSchema.parse(req.body);
    const { entry, duplicate } = await deps.repo.append({
      eventId: body.eventId,
      service: body.service,
      action: body.action,
      actorId: body.actorId ?? null,
      correlationId: body.correlationId,
      occurredAt: new Date(body.occurredAt).toISOString(),
      payload: body.payload,
    });
    res.status(duplicate ? 200 : 201).json({ seq: entry.seq, hash: entry.hash });
  });

  app.get("/audit/events", requireAuth(deps.publicKeyPem, ["officer", "admin"]), async (req, res) => {
    const { limit, offset } = listSchema.parse(req.query);
    const events = await deps.repo.list(limit, offset);
    res.json({ events, limit, offset });
  });

  app.get("/audit/verify", async (_req, res) => {
    res.json(verifyChain(await deps.repo.all()));
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}