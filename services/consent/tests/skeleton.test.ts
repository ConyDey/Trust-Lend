import { generateKeyPairSync, randomUUID } from "node:crypto";
import { signToken } from "@trustlend/common";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";

const keys = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

function makeApp() {
  const emitAudit = vi.fn(async () => true);
  const app = createApp({ publicKeyPem: keys.publicKey, emitAudit });
  return { app, emitAudit };
}

describe("consent skeleton", () => {
  it("health returns ok", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", service: "consent" });
  });

  it("ping without a token returns 401 in the standard error format", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/ping");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
    expect(res.body.error.correlationId).toBeTruthy();
  });

  it("ping with a valid token returns the caller and emits an audit event", async () => {
    const { app, emitAudit } = makeApp();
    const userId = randomUUID();
    const token = await signToken(keys.privateKey, { id: userId, role: "applicant" });
    const res = await request(app).get("/ping").set("Authorization", "Bearer " + token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ service: "consent", userId, role: "applicant" });
    expect(emitAudit).toHaveBeenCalledWith(
      expect.objectContaining({ service: "consent", action: "consent.pinged", actorId: userId }),
    );
  });

  it("unknown route returns 404 NOT_FOUND", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
