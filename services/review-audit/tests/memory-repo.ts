import { buildEntry, type AuditEntry } from "../src/chain";
import type { AuditRepo } from "../src/repo";

export function createMemoryAuditRepo(): AuditRepo & { rows: AuditEntry[] } {
  const rows: AuditEntry[] = [];
  return {
    rows,
    async append(input) {
      const existing = rows.find((r) => r.eventId === input.eventId);
      if (existing) return { entry: existing, duplicate: true };
      const last = rows.at(-1);
      const entry = buildEntry(last ? { seq: last.seq, hash: last.hash } : null, input);
      rows.push(entry);
      return { entry, duplicate: false };
    },
    async list(limit, offset) {
      return [...rows].reverse().slice(offset, offset + limit);
    },
    async all() {
      return [...rows];
    },
  };
}