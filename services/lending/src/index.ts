import { createLogger, optionalEnv, pemFromB64, requireEnv } from "@trustlend/common";
import { createApp } from "./app";

try {
  process.loadEnvFile(); // reads this service's .env when it exists
} catch {
  // no .env file: use the real environment
}

const log = createLogger("lending");
const app = createApp({ publicKeyPem: pemFromB64(requireEnv("JWT_PUBLIC_KEY_B64")) });

const port = Number(optionalEnv("PORT", "4004"));
app.listen(port, () => log.info("lending listening", { port }));
