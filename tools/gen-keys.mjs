import { generateKeyPairSync, randomBytes } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const b64 = (s) => Buffer.from(s, "utf8").toString("base64");

console.log("# Put JWT_PRIVATE_KEY_B64 ONLY in services/identity/.env");
console.log(`JWT_PRIVATE_KEY_B64=${b64(privateKey)}`);
console.log("# Put JWT_PUBLIC_KEY_B64 in every service's .env");
console.log(`JWT_PUBLIC_KEY_B64=${b64(publicKey)}`);
console.log("# Put AUDIT_SERVICE_KEY in review-audit/.env and in every service that emits events");
console.log(`AUDIT_SERVICE_KEY=${randomBytes(24).toString("hex")}`);