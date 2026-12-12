import { createLogger, optionalEnv, pemFromB64, requireEnv } from "@trustlend/common";
import { createApp } from "./app";
import { createPgPool, createPgUserRepo } from "./pg-repo";

try {
  process.loadEnvFile(); // reads services/identity/.env when it exists
} catch {
  // no .env file: use the real environment
}

const log = createLogger("identity");
const app = createApp({
  users: createPgUserRepo(createPgPool(requireEnv("DATABASE_URL"))),
  privateKeyPem: pemFromB64(requireEnv("JWT_PRIVATE_KEY_B64")),
  publicKeyPem: pemFromB64(requireEnv("JWT_PUBLIC_KEY_B64")),
});

const port = Number(optionalEnv("PORT", "4001"));
app.listen(port, () => log.info("identity listening", { port }));