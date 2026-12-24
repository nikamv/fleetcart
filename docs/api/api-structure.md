# API Structure

Base path: `/api/v1`. Responses are JSON. Errors: `{ "success": false, "error": { "code", "message", "details?" } }`.

| Route | Status |
|---|---|
| `GET /health` | Implemented |
| `GET /health/db` | Implemented (reports DB connectivity) |
| `POST /owner/auth/login` | Namespace only, returns 501 |
| `POST /kitchen/auth/login` | Namespace only, returns 501 |
| `POST /customer/auth/login` | Namespace only, returns 501 |

Planned namespaces: `/owner/*`, `/kitchen/*`, `/customer/*`, plus module folders for ingredients, recipes, meals, subscriptions, orders.

## Authentication and boundaries
- JWT access tokens (`JWT_ACCESS_SECRET`), bcrypt password hashes. Refresh tokens planned (`JWT_REFRESH_SECRET`).
- `authenticate` verifies the Bearer token and sets `req.auth` (`userId`, `role`, `businessId`, `kitchenIds`).
- `requireRole(...)` enforces role access.
- Owner routes: role OWNER, scoped by `businessId` from the token.
- Kitchen routes: kitchen roles, scoped to `kitchenIds` from the token.
- Client-sent `business_id`/`kitchen_id` are never used for authorization.