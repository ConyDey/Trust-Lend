import { generateKeyPairSync } from "node:crypto";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { createMemoryRepo } from "./memory-repo";

const keys = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

function makeApp() {
  const emitAudit = vi.fn(async () => true);
  const app = createApp({
    users: createMemoryRepo(),
    privateKeyPem: keys.privateKey,
    publicKeyPem: keys.publicKey,
    emitAudit,
  });
  return { app, emitAudit };
}

const newUser = { fullName: "Riya Sharma", email: "riya@example.com", password: "Passw0rd!" };

describe("identity", () => {
  it("health returns ok", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", service: "identity" });
  });

  it("registers an applicant and emits an audit event", async () => {
    const { app, emitAudit } = makeApp();
    const res = await request(app).post("/auth/register").send(newUser);
    expect(res.status).toBe(201);
    expect(res.body.role).toBe("applicant");
    expect(res.body.passwordHash).toBeUndefined();
    expect(emitAudit).toHaveBeenCalledOnce();
  });

  it("rejects a duplicate email with 409", async () => {
    const { app } = makeApp();
    await request(app).post("/auth/register").send(newUser);
    const res = await request(app).post("/auth/register").send(newUser);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
  });

  it("rejects a short password with 400", async () => {
    const { app } = makeApp();
    const res = await request(app).post("/auth/register").send({ ...newUser, password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("logs in and returns a working token", async () => {
    const { app } = makeApp();
    await request(app).post("/auth/register").send(newUser);
    const login = await request(app).post("/auth/login").send({ email: newUser.email, password: newUser.password });
    expect(login.status).toBe(200);
    const me = await request(app).get("/auth/me").set("Authorization", `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(newUser.email);
  });

  it("rejects a wrong password with 401", async () => {
    const { app } = makeApp();
    await request(app).post("/auth/register").send(newUser);
    const res = await request(app).post("/auth/login").send({ email: newUser.email, password: "wrong-password" });
    expect(res.status).toBe(401);
  });

  it("rejects /auth/me without a token", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error.correlationId).toBeTruthy();
  });

  it("publishes the public key as JWKS", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/.well-known/jwks.json");
    expect(res.status).toBe(200);
    expect(res.body.keys[0].kty).toBe("RSA");
    expect(res.body.keys[0].d).toBeUndefined(); // private part must never appear
  });
});