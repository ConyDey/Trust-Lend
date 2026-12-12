import { generateKeyPairSync, randomUUID } from "node:crypto";
import { signToken } from "@trustlend/common";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { createMemoryAuditRepo } from "./memory-repo";

const KEY = "test-service-key";
const keys = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

function makeApp() {
  const repo = createMemoryAuditRepo();
  const app = createApp({ repo, publicKeyPem: keys.publicKey, serviceKey: KEY });
  return { app, repo };
}

const event = (over: Record<string, unknown> = {}) => ({
  eventId: randomUUID(),
  service: "identity",
  action: "user.registered",
  actorId: randomUUID(),
  correlationId: "corr-1",
  occurredAt: "2026-12-12T10:00:00.000Z",
  payload: { role: "applicant" },
  ...over,
});

const post = (app: ReturnType<typeof makeApp>["app"], body: unknown) =>
  request(app).post("/audit/events").set("X-Service-Key", KEY).send(body as object);

describe("review-audit", () => {
  it("health returns ok", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/health");
    expect(res.body).toEqual({ status: "ok", service: "review-audit" });
  });

  it("rejects a missing or wrong service key", async () => {
    const { app } = makeApp();
    const none = await request(app).post("/audit/events").send(event());
    const wrong = await request(app).post("/audit/events").set("X-Service-Key", "nope").send(event());
    expect(none.status).toBe(401);
    expect(wrong.status).toBe(401);
  });

  it("rejects an invalid event with 400", async () => {
    const { app } = makeApp();
    const res = await post(app, event({ action: "BadAction" }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("appends events and verifies the chain", async () => {
    const { app } = makeApp();
    const a = await post(app, event());
    const b = await post(app, event({ action: "user.logged_in" }));
    expect(a.status).toBe(201);
    expect(a.body.seq).toBe(1);
    expect(b.body.seq).toBe(2);
    const verify = await request(app).get("/audit/verify");
    expect(verify.body).toEqual({ valid: true, checked: 2, brokenAtSeq: null });
  });

  it("treats a repeated eventId as a duplicate", async () => {
    const { app, repo } = makeApp();
    const e = event();
    await post(app, e);
    const again = await post(app, e);
    expect(again.status).toBe(200);
    expect(again.body.seq).toBe(1);
    expect(repo.rows).toHaveLength(1);
  });

  it("detects a changed entry", async () => {
    const { app, repo } = makeApp();
    await post(app, event());
    await post(app, event());
    await post(app, event());
    repo.rows[1].payload = { role: "admin" };
    const verify = await request(app).get("/audit/verify");
    expect(verify.body.valid).toBe(false);
    expect(verify.body.brokenAtSeq).toBe(2);
  });

  it("detects a deleted entry", async () => {
    const { app, repo } = makeApp();
    await post(app, event());
    await post(app, event());
    await post(app, event());
    repo.rows.splice(1, 1);
    const verify = await request(app).get("/audit/verify");
    expect(verify.body.valid).toBe(false);
    expect(verify.body.brokenAtSeq).toBe(2);
  });

  it("requires a token to list events", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/audit/events");
    expect(res.status).toBe(401);
  });

  it("forbids applicants from listing events", async () => {
    const { app } = makeApp();
    const token = await signToken(keys.privateKey, { id: randomUUID(), role: "applicant" });
    const res = await request(app).get("/audit/events").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it("lets an officer list events, newest first", async () => {
    const { app } = makeApp();
    await post(app, event());
    await post(app, event({ action: "user.logged_in" }));
    const token = await signToken(keys.privateKey, { id: randomUUID(), role: "officer" });
    const res = await request(app).get("/audit/events").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.events[0].seq).toBe(2);
  });
});