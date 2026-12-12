import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [name, port] = process.argv.slice(2);
if (!name || !port || !/^[a-z]+$/.test(name) || !/^\d{4}$/.test(port)) {
  console.error("Usage: node tools/new-service.mjs <name> <port>   (name: lowercase letters only)");
  process.exit(1);
}

const dir = join("services", name);
if (existsSync(join(dir, "package.json"))) {
  console.error(dir + " already has a package.json. Nothing changed.");
  process.exit(1);
}
mkdirSync(join(dir, "src"), { recursive: true });
mkdirSync(join(dir, "tests"), { recursive: true });
rmSync(join(dir, ".gitkeep"), { force: true });

// Reuse the dependency versions identity already uses, minus the database driver.
const identity = JSON.parse(readFileSync("services/identity/package.json", "utf8"));
const drop = new Set(["pg", "@types/pg"]);
const pick = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !drop.has(k)));
const pkg = {
  name: "@trustlend/" + name,
  version: "0.1.0",
  private: true,
  type: "module",
  scripts: {
    dev: "tsx watch src/index.ts",
    build: "tsc --noEmit",
    typecheck: "tsc --noEmit",
    test: "vitest run",
  },
  dependencies: pick(identity.dependencies),
  devDependencies: pick(identity.devDependencies),
};

const tsconfig = `{
  "extends": "../../tsconfig.base.json",
  "include": ["src", "tests"]
}
`;

const appTs = `import {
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
    res.json({ status: "ok", service: "__NAME__" });
  });

  // Skeleton endpoint: proves the token check and the audit link work. Replace it with real endpoints.
  app.get("/ping", requireAuth(deps.publicKeyPem), (_req, res) => {
    const user = res.locals.user as AuthUser;
    void emit({
      service: "__NAME__",
      action: "__NAME__.pinged",
      actorId: user.id,
      correlationId: String(res.locals.correlationId),
      payload: { role: user.role },
    });
    res.json({ service: "__NAME__", userId: user.id, role: user.role });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
`;

const indexTs = `import { createLogger, optionalEnv, pemFromB64, requireEnv } from "@trustlend/common";
import { createApp } from "./app";

try {
  process.loadEnvFile(); // reads this service's .env when it exists
} catch {
  // no .env file: use the real environment
}

const log = createLogger("__NAME__");
const app = createApp({ publicKeyPem: pemFromB64(requireEnv("JWT_PUBLIC_KEY_B64")) });

const port = Number(optionalEnv("PORT", "__PORT__"));
app.listen(port, () => log.info("__NAME__ listening", { port }));
`;

const testTs = `import { generateKeyPairSync, randomUUID } from "node:crypto";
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

describe("__NAME__ skeleton", () => {
  it("health returns ok", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", service: "__NAME__" });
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
    expect(res.body).toEqual({ service: "__NAME__", userId, role: "applicant" });
    expect(emitAudit).toHaveBeenCalledWith(
      expect.objectContaining({ service: "__NAME__", action: "__NAME__.pinged", actorId: userId }),
    );
  });

  it("unknown route returns 404 NOT_FOUND", async () => {
    const { app } = makeApp();
    const res = await request(app).get("/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
`;

const fill = (s) => s.replaceAll("__NAME__", name).replaceAll("__PORT__", port);
writeFileSync(join(dir, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
writeFileSync(join(dir, "tsconfig.json"), tsconfig);
writeFileSync(join(dir, "src", "app.ts"), fill(appTs));
writeFileSync(join(dir, "src", "index.ts"), fill(indexTs));
writeFileSync(join(dir, "tests", "skeleton.test.ts"), fill(testTs));
console.log("Created " + dir + " on port " + port + ". Next: pnpm install");