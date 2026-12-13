import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const app = createApp();

describe("sim", () => {
  it("health returns ok", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      service: "sim",
    });

    expect(res.headers["x-correlation-id"]).toBeTruthy();
  });

  it("unknown routes return standard 404 error", async () => {
    const res = await request(app).get("/unknown");

    expect(res.status).toBe(404);

    expect(res.body.error).toMatchObject({
      code: "NOT_FOUND",
      message: "GET /unknown not found",
      correlationId: expect.any(String),
    });

    expect(res.headers["x-correlation-id"]).toBe(
      res.body.error.correlationId,
    );
  });

  it("preserves an existing correlation ID", async () => {
    const correlationId = "sim-test-123";

    const res = await request(app)
      .get("/health")
      .set("X-Correlation-Id", correlationId);

    expect(res.headers["x-correlation-id"]).toBe(correlationId);
  });
});