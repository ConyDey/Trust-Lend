import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signToken, verifyToken } from "../src/auth";

function makeKeys() {
  return generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
}

describe("jwt helpers", () => {
  it("round-trips the user id and role", async () => {
    const k = makeKeys();
    const token = await signToken(k.privateKey, { id: "11111111-1111-4111-8111-111111111111", role: "officer" });
    const user = await verifyToken(k.publicKey, token);
    expect(user).toEqual({ id: "11111111-1111-4111-8111-111111111111", role: "officer" });
  });

  it("rejects a token signed with a different key", async () => {
    const a = makeKeys();
    const b = makeKeys();
    const token = await signToken(a.privateKey, { id: "u1", role: "applicant" });
    await expect(verifyToken(b.publicKey, token)).rejects.toMatchObject({ status: 401 });
  });

  it("rejects a tampered token", async () => {
    const k = makeKeys();
    const token = await signToken(k.privateKey, { id: "u1", role: "applicant" });
    const tampered = token.slice(0, -4) + "AAAA";
    await expect(verifyToken(k.publicKey, tampered)).rejects.toMatchObject({ status: 401 });
  });
});