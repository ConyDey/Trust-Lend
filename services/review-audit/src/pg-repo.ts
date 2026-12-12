import type pg from "pg";
import { buildEntry, type AuditEntry } from "./chain";
import type { AuditRepo } from "./repo";

interface Row {
  seq: number;
  event_id: string;
  service: string;
  action: string;
  actor_id: string | null;
  correlation_id: string;
  occurred_at: Date;
  payload: Record<string, unknown>;
  prev_hash: string;
  hash: string;
}

const toEntry = (r: Row): AuditEntry => ({
  seq: r.seq,
  eventId: r.event_id,
  service: r.service,
  action: r.action,
  actorId: r.actor_id,
  correlationId: r.correlation_id,
  occurredAt: r.occurred_at.toISOString(),
  payload: r.payload,
  prevHash: r.prev_hash,
  hash: r.hash,
});

const LOCK_KEY = 727001; // one writer at a time, so the chain can never fork

export function createPgAuditRepo(pool: pg.Pool): AuditRepo {
  return {
    async append(input) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock($1)", [LOCK_KEY]);

        const existing = await client.query<Row>("SELECT * FROM audit_events WHERE event_id = $1", [input.eventId]);
        if (existing.rows[0]) {
          await client.query("COMMIT");
          return { entry: toEntry(existing.rows[0]), duplicate: true };
        }

        const last = await client.query<Row>("SELECT * FROM audit_events ORDER BY seq DESC LIMIT 1");
        const entry = buildEntry(last.rows[0] ? { seq: last.rows[0].seq, hash: last.rows[0].hash } : null, input);
        await client.query(
          `INSERT INTO audit_events
             (seq, event_id, service, action, actor_id, correlation_id, occurred_at, payload, prev_hash, hash)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)`,
          [
            entry.seq,
            entry.eventId,
            entry.service,
            entry.action,
            entry.actorId,
            entry.correlationId,
            entry.occurredAt,
            JSON.stringify(entry.payload),
            entry.prevHash,
            entry.hash,
          ],
        );
        await client.query("COMMIT");
        return { entry, duplicate: false };
      } catch (e) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw e;
      } finally {
        client.release();
      }
    },

    async list(limit, offset) {
      const r = await pool.query<Row>("SELECT * FROM audit_events ORDER BY seq DESC LIMIT $1 OFFSET $2", [limit, offset]);
      return r.rows.map(toEntry);
    },

    async all() {
      const r = await pool.query<Row>("SELECT * FROM audit_events ORDER BY seq ASC");
      return r.rows.map(toEntry);
    },
  };
}