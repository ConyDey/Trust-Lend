import type { AuditEntry, AuditInput } from "./chain";

export interface AppendResult {
  entry: AuditEntry;
  duplicate: boolean;
}

export interface AuditRepo {
  /** Adds the event to the end of the chain. A repeated eventId returns the existing entry. */
  append(input: AuditInput): Promise<AppendResult>;
  /** Newest first. */
  list(limit: number, offset: number): Promise<AuditEntry[]>;
  /** Oldest first. */
  all(): Promise<AuditEntry[]>;
}