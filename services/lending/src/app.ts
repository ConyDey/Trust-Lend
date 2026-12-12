import {
  correlationMiddleware,
  emitAuditEvent,
  errorHandler,
  notFoundHandler,
  requireAuth,
  type AuthUser,
} from "@trustlend/common";
import express from "express";

export interface AppDeps {
  publicKeyPem: string;
  emitAudit?: typeof emitAuditEvent;
}

export function createApp(deps: AppDeps) {
  const emit = deps.emitAudit ?? emitAuditEvent;
  const app = express();
  app.use(correlationMiddleware);
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "lending" });
  });

  // Skeleton endpoint: proves the token check and the audit link work. Replace it with real endpoints.
  app.get("/ping", requireAuth(deps.publicKeyPem), (_req, res) => {
    const user = res.locals.user as AuthUser;
    void emit({
      service: "lending",
      action: "lending.pinged",
      actorId: user.id,
      correlationId: String(res.locals.correlationId),
      payload: { role: user.role },
    });
    res.json({ service: "lending", userId: user.id, role: user.role });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
