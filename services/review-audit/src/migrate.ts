import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { requireEnv } from "@trustlend/common";
import { createPgPool } from "./pg-pool";

try {
  process.loadEnvFile();
} catch {
  // no .env file
}

// MIGRATE_DATABASE_URL (owner account) wins if set, so the app can use a restricted account.
const pool = createPgPool(process.env.MIGRATE_DATABASE_URL || requireEnv("DATABASE_URL"));
const dir = join(import.meta.dirname, "..", "migrations");

await pool.query(
  "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
);
for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  const done = await pool.query("SELECT 1 FROM schema_migrations WHERE name = $1", [file]);
  if (done.rowCount) {
    console.log("skip", file);
    continue;
  }
  await pool.query(readFileSync(join(dir, file), "utf8"));
  await pool.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
  console.log("applied", file);
}
await pool.end();