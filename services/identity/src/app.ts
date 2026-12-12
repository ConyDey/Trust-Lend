import { createPublicKey, randomUUID } from "node:crypto";
import {
  AppError,
  correlationMiddleware,
  emitAuditEvent,
  errorHandler,
  notFoundHandler,
  requireAuth,
  signToken,
  type AuthUser,
} from "@trustlend/common";
import express from "express";
import { z } from "zod";
import { hashPassword, verifyPassword } from "./lib/password";
import type { UserRepo } from "./users";

export interface AppDeps {
  users: UserRepo;
  privateKeyPem: string;
  publicKeyPem: string;
  emitAudit?: typeof emitAuditEvent;
}

const registerSchema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string().min(1),
});

const TOKEN_SECONDS = 3600;

export function createApp(deps: AppDeps) {
  const emit = deps.emitAudit ?? emitAuditEvent;
  const publicJwk = createPublicKey(deps.publicKeyPem).export({ format: "jwk" });
  const jwks = { keys: [{ ...publicJwk, use: "sig", alg: "RS256", kid: "trustlend-1" }] };

  const app = express();
  app.use(correlationMiddleware);
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "identity" });
  });

  app.get("/.well-known/jwks.json", (_req, res) => {
    res.json(jwks);
  });

  app.post("/auth/register", async (req, res) => {
    const body = registerSchema.parse(req.body);
    const user = {
      id: randomUUID(),
      fullName: body.fullName,
      email: body.email,
      passwordHash: await hashPassword(body.password),
      role: "applicant" as const,
      createdAt: new Date(),
    };
    await deps.users.create(user);
    void emit({
      service: "identity",
      action: "user.registered",
      actorId: user.id,
      correlationId: String(res.locals.correlationId),
      payload: { role: user.role },
    });
    res.status(201).json({ id: user.id, fullName: user.fullName, email: user.email, role: user.role });
  });

  app.post("/auth/login", async (req, res) => {
    const body = loginSchema.parse(req.body);
    const user = await deps.users.findByEmail(body.email);
    const ok = user ? await verifyPassword(body.password, user.passwordHash) : false;
    if (!user || !ok) throw new AppError(401, "UNAUTHORIZED", "Invalid email or password");
    const token = await signToken(deps.privateKeyPem, { id: user.id, role: user.role }, `${TOKEN_SECONDS}s`);
    void emit({
      service: "identity",
      action: "user.logged_in",
      actorId: user.id,
      correlationId: String(res.locals.correlationId),
      payload: {},
    });
    res.json({ token, expiresIn: TOKEN_SECONDS });
  });

  app.get("/auth/me", requireAuth(deps.publicKeyPem), async (_req, res) => {
    const auth = res.locals.user as AuthUser;
    const user = await deps.users.findById(auth.id);
    if (!user) throw new AppError(401, "UNAUTHORIZED", "User no longer exists");
    res.json({ id: user.id, fullName: user.fullName, email: user.email, role: user.role });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}