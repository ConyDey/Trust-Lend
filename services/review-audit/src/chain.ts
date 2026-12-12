import { createHash } from "node:crypto";

export const GENESIS_HASH = "0".repeat(64);

export interface AuditInput {
  eventId: string;
  service: string;
  action: string;
  actorId: string | null;
  correlationId: string;
  occurredAt: string; // normalised ISO string, e.g. 2026-12-12T10:00:00.000Z
  payload: Record<string, unknown>;
}

export interface AuditEntry extends AuditInput {
  seq: number;
  prevHash: string;
  hash: string;
}

/** JSON with sorted keys, so the same data always gives the same text. */
export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`).join(",")}}`;
}

export function computeHash(entry: Omit<AuditEntry, "hash">): string {
  return createHash("sha256").update(canonicalize(entry)).digest("hex");
}

export function buildEntry(prev: { seq: number; hash: string } | null, input: AuditInput): AuditEntry {
  const base = { ...input, seq: prev ? prev.seq + 1 : 1, prevHash: prev ? prev.hash : GENESIS_HASH };
  return { ...base, hash: computeHash(base) };
}

export interface VerifyResult {
  valid: boolean;
  checked: number;
  brokenAtSeq: number | null;
}

/** Entries must be sorted by seq ascending. */
export function verifyChain(entries: AuditEntry[]): VerifyResult {
  let prevHash = GENESIS_HASH;
  let expectedSeq = 1;
  let checked = 0;
  for (const entry of entries) {
    const { hash, ...rest } = entry;
    const ok = entry.seq === expectedSeq && entry.prevHash === prevHash && computeHash(rest) === hash;
    if (!ok) return { valid: false, checked, brokenAtSeq: expectedSeq };
    prevHash = hash;
    expectedSeq += 1;
    checked += 1;
  }
  return { valid: true, checked, brokenAtSeq: null };
}