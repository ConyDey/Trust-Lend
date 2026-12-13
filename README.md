# TrustLend

**Fair, explainable loan decisions for people with no credit history, built on consent and a tamper-evident audit trail.**

TrustLend is a final-year student prototype of a lending platform. An applicant uploads an ID, is screened, gives time-limited consent to share bank data, is scored from their real cash flow with plain-English reasons, and an officer makes the final decision. Every important action is written to a hash-chained audit log that detects tampering.

> **Prototype notice:** all data is synthetic. TrustLend is *inspired by* the Account Aggregator framework, RBI digital lending guidelines and the DPDP Act 2023. It does not claim compliance with any of them.

**Status as of 13 Dec 2026:** the login and audit foundations work end to end. Most other services are skeletons. See [Service status](#service-status).

---

## Why it stands out

**USP.** Gig workers and first-time earners have steady income but no credit file. TrustLend scores them from bank statements they share *only with their consent*, explains every score in plain language, and keeps a human in the loop for unclear cases.

**WOW factor.** Change one row of the audit log directly in the database, and the system instantly reports the exact entry where history was broken. Try it with one command: `pnpm demo`.

Design principles:
- **Consent first:** purpose, scope and expiry are recorded, and consent can be revoked.
- **AI explains, never decides:** an officer makes the final call.
- **Humans for the hard cases:** an unclear name match or a low-confidence score goes to a review queue.
- **Everything is accountable:** each service writes to the same tamper-evident log.

## The journey (example applicant: Riya)

1. Riya signs up and logs in.
2. She enters her ID details.
3. She is screened against a watchlist (fuzzy name match, risk tier).
4. She gives consent: what data, why, and for how long.
5. A mock bank statement is released, only while her consent is active.
6. A model scores her cash flow and returns reasons.
7. An officer approves or rejects, then a repayment schedule is created.

## Architecture

```mermaid
flowchart TD
  web["Web app (Next.js)"]
  subgraph backend["Backend services (one Neon DB each)"]
    identity["identity: login, roles, tokens"]
    kyc["kyc: ID check, screening"]
    consent["consent: permission records"]
    lending["lending: loans, repayments"]
    scoring["scoring (Python): score and reasons"]
    sim["sim: fake bank and Account Aggregator"]
  end
  audit["review-audit: hash-chained log, review queue"]

  web --> identity
  web --> kyc
  web --> consent
  web --> lending
  web --> audit
  consent --> sim
  lending --> scoring
  identity -.events.-> audit
  kyc -.events.-> audit
  consent -.events.-> audit
  lending -.events.-> audit

  classDef active fill:#E1F3EC,stroke:#0B5A44,color:#0B5A44,stroke-width:2px;
  classDef skeleton fill:#FAEBD7,stroke:#B7791F,color:#6b4410;
  classDef planned fill:#f2f2f2,stroke:#999999,color:#555555,stroke-dasharray:4 3;
  class identity,audit active;
  class kyc,consent,lending,sim,web skeleton;
  class scoring planned;
```

Green = **active** (works end to end). Amber = **skeleton** (runs, checks the token, sends an audit event, nothing more). Gray dashed = **not started**.

How the pieces fit together:
- Each service has **one job and its own database** (a separate Neon project). No service reads another service's database.
- Services talk over **HTTP** using the agreed formats in [`contracts/`](contracts/).
- Login issues an **RS256-signed JWT**. Every other service verifies it with the public key, so no service needs the user's password.
- Every service sends events to **review-audit**, which links each entry to the previous one with a SHA-256 hash.

## Service status

| Service | Port | Tech | Status | Today | Next |
|---|---|---|---|---|---|
| **identity** | 4001 | TypeScript, Express 5, Postgres | Active | Register, login, signed JWT, public key endpoint, `/auth/me`, audit events | Role management |
| **review-audit** | 4005 | TypeScript, Express 5, Postgres | Active | Hash-chained log, add and list events, `/audit/verify` | Review queue, insert-only database role |
| **kyc** | 4002 | TypeScript | Skeleton | Health, token check, audit event | ID intake, fuzzy name screening (`pg_trgm`), watchlist |
| **consent** | 4003 | TypeScript | Skeleton | Health, token check, audit event | Consent records, expiry, revoke, statement fetch |
| **lending** | 4004 | TypeScript | Skeleton | Health, token check, audit event | Officer decision, repayment schedule, reminders |
| **sim** | 4006 | TypeScript | Skeleton | Health only | Synthetic statement generator, mock bank, mock Account Aggregator |
| **scoring** | 4007 | Python, FastAPI | Not started | None | Features, trained model, SHAP reasons, confidence |
| **web** | 3000 | Next.js, Tailwind | Skeleton | Shell, theme, shared components, role-aware navigation, API helpers | Login, dashboards, consent, loan status, review queue |

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js, React, Tailwind |
| Backend | TypeScript, Express 5, Zod, `pg` with plain SQL migrations |
| Scoring | Python, FastAPI, scikit-learn, SHAP (planned) |
| Data | PostgreSQL on Neon, one project per service |
| Auth | RS256 JWT (`jose`), scrypt password hashing |
| Audit | SHA-256 hash chain |
| Process | pnpm workspaces, fork-and-PR workflow, GitHub issues and project board |

## Repository layout

```
services/
  identity/        login, roles, tokens
  kyc/             ID check and screening
  consent/         consent records and statement access
  lending/         loans and repayments
  review-audit/    hash-chained audit log and review queue
  scoring/         Python scoring service (planned)
sim/               mock bank and mock Account Aggregator
web/               Next.js app (applicant, officer, admin)
packages/common/   shared code: errors, logging, JWT helpers, audit client
contracts/         API conventions, OpenAPI files, event JSON Schema
tools/             key generator, demo script, service generator
docs/, design/, tests/, ml/
```

## Getting started

**Requirements:** Node.js 22 or newer, pnpm 10, a free [Neon](https://neon.com) account. Python 3.11 or newer is needed for scoring later.

On Windows, if `pnpm` fails to start, run `corepack disable` and then `npm install -g pnpm@10`.

```bash
git clone https://github.com/WayMark-Foundation/Trust-Lend.git
cd Trust-Lend
pnpm install
```

**1. Create the databases.** Create a Neon project for `identity` and one for `review-audit`.

**2. Generate keys.** Run `node tools/gen-keys.mjs`. It prints the signing keys and a service key. Keep the output private.

**3. Create a `.env` file in each service folder.** These files are git-ignored. Never commit them. Variable names are in [`.env.example`](.env.example).

| Service | Variables |
|---|---|
| identity | `PORT`, `DATABASE_URL`, `JWT_PRIVATE_KEY_B64`, `JWT_PUBLIC_KEY_B64`, `AUDIT_SERVICE_KEY`, `REVIEW_AUDIT_URL` |
| review-audit | `PORT`, `DATABASE_URL`, `MIGRATE_DATABASE_URL` (optional), `JWT_PUBLIC_KEY_B64`, `AUDIT_SERVICE_KEY` |
| kyc, consent, lending | `PORT`, `JWT_PUBLIC_KEY_B64`, `AUDIT_SERVICE_KEY`, `REVIEW_AUDIT_URL` |

The public key and the service key must be identical in every service.

**4. Create the tables and demo accounts.**

```bash
pnpm --filter @trustlend/identity migrate
pnpm --filter @trustlend/identity seed
pnpm --filter @trustlend/review-audit migrate
```

`seed` creates a demo officer and a demo admin. Set `SEED_PASSWORD` to choose their password.

**5. Run everything.**

```bash
pnpm dev
```

Then open http://localhost:3000.

**6. Run the demo.**

```bash
pnpm demo:quick   # register, log in, view the audit log, verify
pnpm demo         # also includes the tamper test (needs the Neon SQL editor)
```

**Tests:** `pnpm test`

If a Neon host name will not resolve on your network, set your DNS servers to 1.1.1.1 and 8.8.8.8. Free Neon databases also pause when idle, so the first request after a break can take a few seconds.

## Roadmap

| Dates | Focus |
|---|---|
| 15 Dec 2026 | Progress presentation: foundations, audit demo, UI screens |
| 16 to 22 Dec | kyc, consent, sim |
| 23 to 31 Dec | Scoring model and statement fetch |
| 1 to 7 Jan | Lending, review queue, connect the UI to the backend |
| 8 Jan | Feature freeze |
| 8 to 14 Jan | Bug fixes, demo data, backup video |
| 15 Jan 2027 | Final presentation |

Known limits and planned hardening:
- The audit chain **detects** edits and deleted entries in the middle. Removing only the newest entries is not yet detected, so the latest hash should also be stored elsewhere.
- The audit service should use a database account that can only insert rows.
- The scoring model will be trained on synthetic data, so it learns the rules of our data generator. We plan to also test it on a public credit dataset.

## License

Released under the [Apache License 2.0](LICENSE).

## Team

| Name | Focus |
|---|---|
| Jeet Burman | Team lead, architecture, backend services, integration |
| Samrajnee Bhattacharjee | Web app, scoring, consent, presentation |
| Sony Dey | Mock bank and Account Aggregator, finance library, testing |
| Soumyajit Podder | UI pages |

## Contributing

Work is issue-driven. Fork the repo, create a branch, make one small change, and open a pull request with `Closes #<issue number>`. See [CONTRIBUTING.md](CONTRIBUTING.md) and [CONTEXT.md](CONTEXT.md) for the conventions.