import pg from "pg";

export function createPgPool(connectionString: string): pg.Pool {
  // Long timeout: free Neon databases take a few seconds to wake up.
  return new pg.Pool({ connectionString, connectionTimeoutMillis: 15000, max: 5 });
}