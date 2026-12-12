import { createLogger, optionalEnv, pemFromB64, requireEnv } from "@trustlend/common";
import { createApp } from "./app";
import { createPgPool } from "./pg-pool";
import { createPgAuditRepo } from "./pg-repo";

try {
  process.loadEnvFile(); // reads services/review-audit/.env when it exists
} catch {
  // no .env file: use the real environment
}

const log = createLogger("review-audit");
const app = createApp({
  repo: createPgAuditRepo(createPgPool(requireEnv("DATABASE_URL"))),
  publicKeyPem: pemFromB64(requireEnv("JWT_PUBLIC_KEY_B64")),
  serviceKey: requireEnv("AUDIT_SERVICE_KEY"),
});

const port = Number(optionalEnv("PORT", "4005"));
app.listen(port, () => log.info("review-audit listening", { port }));