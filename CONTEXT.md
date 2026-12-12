# TrustLend: project context (paste this into your LLM before any task)

TrustLend is a student prototype of a loan platform for people with no credit history.
Applicant uploads ID, gets screened, gives consent, a mock bank statement is fetched,
a model scores it with SHAP reasons, an officer approves or rejects, every step is
written to a hash-chained audit log. Synthetic data only. "Inspired by" the Account
Aggregator framework and RBI digital lending guidelines.

## Services and ports
| Folder | Language | Port | Owns |
|---|---|---|---|
| services/identity | TypeScript (Express 5) | 4001 | login, roles, JWT |
| services/kyc | TypeScript | 4002 | ID details, screening, watchlist |
| services/consent | TypeScript | 4003 | consent records, statement fetch |
| services/lending | TypeScript | 4004 | loans, repayments, reminders |
| services/review-audit | TypeScript | 4005 | review queue, audit hash chain |
| sim | TypeScript | 4006 | mock bank + mock Account Aggregator |
| services/scoring | Python (FastAPI) | 4007 | features, score, SHAP reasons |
| web | Next.js | 3000 | applicant, officer, admin screens |
packages/common | TypeScript | | shared: errors, logger, auth (JWT), audit-client, env helpers
| contracts/ | | | OpenAPI files, event JSON Schemas. Jeet only. |

## Rules (never break these)
1. Each service owns its own database (separate Neon project). Never read another
   service's database. Talk over HTTP using the contracts.
2. Money is an integer in paise. Never use floats for money.
3. No real personal data. Never store a full Aadhaar number. Use synthetic data.
4. No secrets in git. Real values live in each service's `.env` (ignored by git).
5. Edit only your own folder. Do not change `contracts/` or `packages/` without Jeet.
6. IDs are UUIDs. Timestamps are ISO 8601 UTC. JSON keys are camelCase. DB columns are snake_case.
7. The AI may explain a decision but never change it. Explanations must match real SHAP reasons.
8. Every important action sends an audit event through `@trustlend/common`.

## Shared conventions
- Auth: `Authorization: Bearer <JWT>`. RS256, issuer `trustlend-identity`, audience `trustlend`.
  Claims: `sub` (user UUID), `role` (`applicant` | `officer` | `admin`), `iat`, `exp`.
- Every request carries `X-Correlation-Id`. Create one if missing and pass it on.
- Error body for every non-2xx response:
  `{ "error": { "code": "STRING_CODE", "message": "human text", "correlationId": "..." } }`
- Every service exposes `GET /health` returning `{ "status": "ok", "service": "<name>" }`.

## Workflow
Fork-based. Sync your fork, create a branch (`feat/<service>-<thing>`), make one small change,
open a PR to `WayMark-Foundation/Trust-Lend`. Jeet reviews and merges. One task per PR.

## When using an LLM
Paste this file plus your task brief. Ask it to follow the rules above, to keep changes
inside the listed files, and to explain what it did in plain English. Do not accept
code you do not understand: ask it to explain until you can explain it yourself.

## Service package conventions (TypeScript)
- ESM (`"type": "module"`), TypeScript strict, Node 22+, Express 5, Zod for validation, Vitest + supertest for tests, tsx for dev.
- Scripts: `dev` is `tsx watch src/index.ts`, `test` is `vitest run`, and both `build` and `typecheck` are `tsc --noEmit`. There is no compile step: services run TypeScript directly through `tsx`.
- Every `tsconfig.json` starts with `"extends": "../../tsconfig.base.json"` (adjust the number of `../` for the folder depth).
- Shared packages export their TypeScript source directly (`"main": "./src/index.ts"`), so no build is needed before a service can use them.
- Relative imports in our own code don't need a file extension, for example `import { x } from "./lib/x"`.
- Layout: `src/app.ts` exports `createApp()` (no listen), `src/index.ts` starts the server, `src/routes/`, `src/lib/`, `tests/`.
- Port comes from env `PORT`, defaulting to the port in the table above.
- If `X-Correlation-Id` is missing, generate one with `crypto.randomUUID()`.
- Unknown routes return 404 with error code `NOT_FOUND`, in the standard error format.
- Install a dependency with `pnpm --filter <package-name> add <dep>` from the repo root.
- Database access: the `pg` library with plain SQL. No Prisma, no ORM. Schema changes go in `migrations/NNN_name.sql` (applied in filename order by `pnpm --filter <pkg> migrate`). Never write personal data to logs or audit payloads.

## Frontend rules (web/)
- Next.js app router, TypeScript, Tailwind. Pages in `web/src/app/`, components in `web/src/components/<area>/`.
- Use shared components from `web/src/components/ui` (Button, Card, Input, Badge, Table, PageHeader). Do not invent new colours.
- Theme colours are Tailwind classes: bg-bg, bg-card, text-brand, text-warn, bg-warn-bg, text-text.
- web/ uses TypeScript 5 and its own tsconfig; it does not extend the base config. Pages import shared parts with import { Button, Card } from "@/components/ui" and useAuth from @/lib/auth.
- Mock data goes in `web/src/mocks/`. Money is integer paise, shown with `formatRupees()` from `web/src/lib/format.ts`.
- Do not call the backend directly until Jeet says so.