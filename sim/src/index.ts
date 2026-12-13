import { createLogger, optionalEnv } from "@trustlend/common";
import { createApp } from "./app";

try {
  process.loadEnvFile();
} catch {
  // No .env file: use existing environment variables.
}

const log = createLogger("sim");
const app = createApp();

const port = Number(optionalEnv("PORT", "4006"));

app.listen(port, () => {
  log.info("sim listening", { port });
});