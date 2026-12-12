# API conventions (frozen: change only via PR approved by Jeet)

- Auth: `Authorization: Bearer <JWT>`, RS256, issuer `trustlend-identity`, audience `trustlend`.
  Claims: `sub` (user UUID), `role` (`applicant` | `officer` | `admin`), `iat`, `exp`. Token lifetime 1 hour.
- Every request may carry `X-Correlation-Id`. Services create one if it is missing, return it in the response header, and pass it on.
- Error body for every non-2xx response:
  `{ "error": { "code": "STRING_CODE", "message": "text", "correlationId": "..." } }`
- Error codes: `VALIDATION_ERROR` 400, `INVALID_JSON` 400, `UNAUTHORIZED` 401, `FORBIDDEN` 403,
  `NOT_FOUND` 404, `CONFLICT` 409, `INTERNAL_ERROR` 500. Services may add specific codes.
- Service-to-service audit calls use the header `X-Service-Key` (shared secret from `AUDIT_SERVICE_KEY`).
- Health: every service has `GET /health` returning `{ "status": "ok", "service": "<name>" }`.