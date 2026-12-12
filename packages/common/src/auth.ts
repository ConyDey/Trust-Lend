import { createPrivateKey, createPublicKey } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import { AppError } from "./errors";

export const JWT_ISSUER = "trustlend-identity";
export const JWT_AUDIENCE = "trustlend";

export type Role = "applicant" | "officer" | "admin";
export interface AuthUser {
  id: string;
  role: Role;
}
const ROLES: Role[] = ["applicant", "officer", "admin"];

/** Keys live in .env as base64 of the PEM text (one line, no newline problems). */
export function pemFromB64(b64: string): string {
  return Buffer.from(b64, "base64").toString("utf8");
}

export async function signToken(privateKeyPem: string, user: AuthUser, expiresIn = "1h"): Promise<string> {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "RS256" })
    .setSubject(user.id)
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(createPrivateKey(privateKeyPem));
}

export async function verifyToken(publicKeyPem: string, token: string): Promise<AuthUser> {
  try {
    const { payload } = await jwtVerify(token, createPublicKey(publicKeyPem), {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: ["RS256"],
    });
    const role = payload.role as Role;
    if (!payload.sub || !ROLES.includes(role)) throw new Error("bad claims");
    return { id: payload.sub, role };
  } catch {
    throw new AppError(401, "UNAUTHORIZED", "Invalid or expired token");
  }
}

/** Express middleware. Puts the user in res.locals.user. */
export function requireAuth(publicKeyPem: string, roles?: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const header = req.header("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) throw new AppError(401, "UNAUTHORIZED", "Missing bearer token");
    const user = await verifyToken(publicKeyPem, token);
    if (roles && !roles.includes(user.role)) throw new AppError(403, "FORBIDDEN", "Role not allowed");
    res.locals.user = user;
    next();
  };
}