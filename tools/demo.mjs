import { createInterface } from "node:readline/promises";

const IDENTITY = process.env.IDENTITY_URL ?? "http://localhost:4001";
const AUDIT = process.env.AUDIT_URL ?? "http://localhost:4005";
const OFFICER = {
  email: process.env.OFFICER_EMAIL ?? "officer@trustlend.test",
  password: process.env.OFFICER_PASSWORD ?? "Demo@12345",
};
const quick = process.argv.includes("--quick"); // skips the tamper part

const paint = (code) => (s) => `\x1b[${code}m${s}\x1b[0m`;
const green = paint(32);
const red = paint(31);
const yellow = paint(33);
const bold = paint(1);
const dim = paint(2);

const step = (n, title) => console.log(`\n${bold(`Step ${n}: ${title}`)}`);
const ok = (m) => console.log(`  ${green("OK")}  ${m}`);
const bad = (m) => console.log(`  ${red("!!")}  ${m}`);
const info = (m) => console.log(`  ${dim(m)}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function die(message, detail) {
  bad(message);
  if (detail !== undefined) console.log("  ", JSON.stringify(detail));
  process.exit(1);
}

async function call(base, path, { method = "GET", body, token } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000), // free Neon databases can take a few seconds to wake up
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // not JSON
  }
  return { status: res.status, data };
}

async function main() {
  console.log(bold("TrustLend demo: identity and the tamper-evident audit log"));

  step(1, "Are the services running?");
  for (const [name, base] of [
    ["identity", IDENTITY],
    ["review-audit", AUDIT],
  ]) {
    try {
      const r = await call(base, "/health");
      if (r.status !== 200) throw new Error("HTTP " + r.status);
      ok(`${name} is up`);
    } catch (e) {
      bad(`${name} is not reachable at ${base} (${e.message})`);
      console.log("  Start everything in another window with: pnpm dev");
      process.exit(1);
    }
  }
  const before = await call(AUDIT, "/audit/verify");
  if (!before.data?.valid) {
    die(`The audit chain is already broken at entry ${before.data?.brokenAtSeq}. Restore the edited row first.`);
  }
  ok(`audit chain is valid before we start (${before.data.checked} entries)`);

  step(2, "Register a new applicant");
  const email = `riya.${Date.now().toString(36)}@example.com`;
  const reg = await call(IDENTITY, "/auth/register", {
    method: "POST",
    body: { fullName: "Riya Sharma", email, password: "Passw0rd!" },
  });
  if (reg.status !== 201) die("Registration failed", reg.data);
  ok(`created ${reg.data.fullName} (${reg.data.email}), role: ${reg.data.role}`);
  const userId = reg.data.id;

  step(3, "Log in and receive a signed token");
  const login = await call(IDENTITY, "/auth/login", { method: "POST", body: { email, password: "Passw0rd!" } });
  if (login.status !== 200) die("Login failed", login.data);
  const token = login.data.token;
  const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  ok(`token received, valid for ${login.data.expiresIn / 60} minutes`);
  info(`the token says: user ${claims.sub}, role ${claims.role}, issued by ${claims.iss}`);

  step(4, "The token opens protected endpoints, and no token does not");
  const me = await call(IDENTITY, "/auth/me", { token });
  if (me.status !== 200) die("/auth/me failed", me.data);
  ok(`with the token: ${me.data.fullName}, role ${me.data.role}`);
  const noToken = await call(IDENTITY, "/auth/me");
  if (noToken.status === 401) ok(`without a token: refused (401 ${noToken.data?.error?.code})`);
  else bad(`without a token we expected 401, got ${noToken.status}`);

  step(5, "Every action is written to the audit log");
  const officer = await call(IDENTITY, "/auth/login", { method: "POST", body: OFFICER });
  if (officer.status !== 200) die("Officer login failed. Did you run the identity seed command?", officer.data);
  let events = [];
  let mine = [];
  for (let i = 0; i < 10; i++) {
    const list = await call(AUDIT, "/audit/events?limit=20", { token: officer.data.token });
    events = list.data?.events ?? [];
    mine = events.filter((e) => e.actorId === userId).sort((a, b) => a.seq - b.seq);
    if (mine.length >= 2) break;
    await sleep(1000); // audit events arrive a moment after the request
  }
  if (mine.length < 2) die("Riya's events did not reach the audit log. Is review-audit running with the same keys?");
  console.table(
    events
      .slice(0, 6)
      .reverse()
      .map((e) => ({
        seq: e.seq,
        service: e.service,
        action: e.action,
        prevHash: e.prevHash.slice(0, 10) + "...",
        hash: e.hash.slice(0, 10) + "...",
      })),
  );
  info("Each entry stores the hash of the one before it. Change any old entry and every hash after it breaks.");

  step(6, "Verify the whole chain");
  const v1 = await call(AUDIT, "/audit/verify");
  if (!v1.data?.valid) die("Chain is not valid", v1.data);
  ok(`chain valid: ${v1.data.checked} entries checked`);

  if (quick) {
    console.log(`\n${green("Quick run finished.")} Run without --quick to include the tamper test.`);
    return;
  }

  step(7, "Tamper with history");
  const target = mine[0]; // Riya's registration event
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  console.log("  In the Neon console, open project trustlend-review-audit > SQL Editor and run:");
  console.log(yellow(`  UPDATE audit_events SET service = 'kyc' WHERE seq = ${target.seq};`));
  await rl.question("  Press Enter after running it... ");
  const v2 = await call(AUDIT, "/audit/verify");
  if (v2.data?.valid) bad("The chain is still valid. Did the UPDATE run in the trustlend-review-audit project?");
  else console.log(`  ${red(bold(`TAMPERING DETECTED: chain broken at entry ${v2.data.brokenAtSeq}`))}`);

  step(8, "Restore the row");
  console.log(yellow(`  UPDATE audit_events SET service = '${target.service}' WHERE seq = ${target.seq};`));
  await rl.question("  Press Enter after running it... ");
  rl.close();
  const v3 = await call(AUDIT, "/audit/verify");
  if (v3.data?.valid) ok(`chain valid again (${v3.data.checked} entries)`);
  else bad(`still broken at entry ${v3.data?.brokenAtSeq}: check the restore statement`);

  console.log(`\n${green("Demo finished.")}`);
}

main().catch((e) => die("Unexpected error: " + e.message));