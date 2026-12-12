import { describe, expect, it } from "vitest";
import { GENESIS_HASH, buildEntry, canonicalize, verifyChain } from "../src/chain";

const input = {
  eventId: "11111111-1111-4111-8111-111111111111",
  service: "identity",
  action: "user.registered",
  actorId: null,
  correlationId: "c1",
  occurredAt: "2026-12-12T10:00:00.000Z",
  payload: { role: "applicant" },
};

describe("chain", () => {
  it("canonicalize ignores key order", () => {
    expect(canonicalize({ a: 1, b: { d: 4, c: 3 } })).toBe(canonicalize({ b: { c: 3, d: 4 }, a: 1 }));
  });

  it("starts from the genesis hash and links each entry to the previous one", () => {
    const first = buildEntry(null, input);
    const second = buildEntry(first, { ...input, eventId: "22222222-2222-4222-8222-222222222222" });
    expect(first.seq).toBe(1);
    expect(first.prevHash).toBe(GENESIS_HASH);
    expect(second.seq).toBe(2);
    expect(second.prevHash).toBe(first.hash);
  });

  it("an empty chain is valid", () => {
    expect(verifyChain([])).toEqual({ valid: true, checked: 0, brokenAtSeq: null });
  });
});