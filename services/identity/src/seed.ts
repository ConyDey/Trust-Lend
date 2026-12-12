import { randomUUID } from "node:crypto";
import { requireEnv } from "@trustlend/common";
import { hashPassword } from "./lib/password";
import { createPgPool, createPgUserRepo } from "./pg-repo";

try {
  process.loadEnvFile();
} catch {
  // no .env file
}

const pool = createPgPool(requireEnv("DATABASE_URL"));
const repo = createPgUserRepo(pool);
const password = process.env.SEED_PASSWORD ?? "Demo@12345";

for (const [fullName, email, role] of [
  ["Demo Officer", "officer@trustlend.test", "officer"],
  ["Demo Admin", "admin@trustlend.test", "admin"],
] as const) {
  if (await repo.findByEmail(email)) {
    console.log("exists", email);
    continue;
  }
  await repo.create({ id: randomUUID(), fullName, email, passwordHash: await hashPassword(password), role, createdAt: new Date() });
  console.log("created", email);
}
await pool.end();