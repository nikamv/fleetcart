# GYMFUEL System Architecture

GYMFUEL is a fitness meal planning and cloud kitchen platform made of three applications that share **one backend** and **one PostgreSQL database**.

| Application | Users | Phase | Status |
|---|---|---|---|
| Owner Web (`apps/owner-web`) | Business Owner | 1 | Foundation + dashboard layout |
| Cloud Kitchen Web (`apps/kitchen-web`) | Kitchen staff | 2 | Not started |
| Customer Mobile (`apps/customer-mobile`) | Customers | 3 | Not started |

```mermaid
flowchart LR
  O[Owner Web] --> API
  K[Kitchen Web] --> API
  C[Customer Mobile] --> API
  API[Express API /api/v1] --> P[Prisma] --> DB[(PostgreSQL)]
```

Frontends never connect to PostgreSQL. All data access and authorization happen in the API.

## Access model

- **Owner**: single business owner. Only role allowed to create kitchen branches, kitchen accounts and staff assignments. Can see all kitchens in the business.
- **Kitchen users**: log in with Owner-created credentials; access only kitchens listed in `kc_staff_kitchens`. Cannot create kitchens or Owner accounts.
- **Customers**: self-register (Phase 3); access only their own data.

`business_id` and `kitchen_id` are derived from the verified JWT (see `apps/api/src/middleware/auth.js`), never trusted from request bodies.

## Packages

- `@gymfuel/shared` - constants and utilities
- `@gymfuel/validation` - Zod schemas shared by frontends and API
- `@gymfuel/api-client` - Axios client factory