# FleetCart System Architecture

FleetCart is a multi-branch B2C + B2B marketplace, branch operations, and live delivery dispatch platform made of four client applications that share **one Express API** and **one PostgreSQL database**.

| Application | Users | Port / Runtime | Status |
|---|---|---|---|
| Owner Web (`apps/owner-web`) | Business Owner | Vite React (`5173`) | Implemented |
| Branch Web (`apps/branch-web`) | Branch Managers & Staff | Vite React (`5174`) | Implemented |
| Customer Mobile (`apps/customer-mobile`) | B2C & B2B Customers | Expo React Native | Implemented |
| Partner Mobile (`apps/partner-mobile`) | Delivery Partners | Expo React Native | Implemented |

```mermaid
flowchart LR
  O[Owner Web] --> API
  B[Branch Web] --> API
  C[Customer Mobile] --> API
  D[Partner Mobile] --> API
  API[Express API /api/v1] --> P[Prisma ORM] --> DB[(PostgreSQL + pg_trgm)]
```

Frontends never connect to PostgreSQL directly. All data access, commission splits, stock locking, and authorization happen in the API.

## Access Model & Security

- **Owner (`OWNER`)**: Single business owner per tenant. Creates branches (with `commissionPct`, `deliveryRadiusKm`, `supportsB2B`/`supportsB2C`, coordinates), branch staff logins, approves delivery partners, and settles payouts with UTR references.
- **Branch Users (`KITCHEN_MANAGER` / `KITCHEN_STAFF`)**: Log in with Owner-created credentials; scoped strictly to branches assigned in `kc_staff_kitchens` (via `x-branch-id` verified against JWT `kitchenIds`). Manage dynamic products, combos, images, orders, and branch wallet.
- **Customers (`CUSTOMER`)**: Self-register; switch between Retail (B2C) and Bulk (B2B) modes, search products/branches, place orders, and track assigned delivery partners + 4-digit delivery OTP.
- **Delivery Partners (`DELIVERY_PARTNER`)**: Self-register and require Owner approval (`isApproved`) before going online. Send GPS heartbeats, claim nearby `OrderDispatch` pings atomically, and verify delivery OTP to credit ledgers.

`businessId` and `kitchenIds` are derived from the verified JWT (`apps/api/src/middleware/auth.js`), never trusted from request bodies.

## High-Concurrency Guarantees

- **Atomic Stock Deduction (`apps/api/src/utils/atomic.js`)**: `deductStockAtomic` uses conditional `updateMany` (`WHERE stockQty >= qty`) inside a transaction with sorted `productId` lock ordering—preventing overselling below `0` and returning `409 INSUFFICIENT_STOCK`.
- **Atomic Partner Claim (`apps/api/src/utils/atomic.js`)**: `claimOrderAtomic` uses conditional `updateMany` (`WHERE partnerId IS NULL`)—guaranteeing only one partner wins a dispatch ping (`409 ORDER_ALREADY_CLAIMED` for competitors).
- **Idempotent Ledger Credits**: On `DELIVERED` (after `deliveryOtp` check), `BranchLedger` and `PartnerLedger` rows are upserted by `orderId`.
- **API Hardening**: `compression()`, `express-rate-limit` on auth/OTP/search/order endpoints, mandatory `page`/`limit` (max 50) pagination, `pg_trgm` GIN indexes on product and branch names, and Cloudinary/local `/uploads/image` (no base64 in PostgreSQL).

## Shared Packages

- `@fleetcart/shared` — roles (`ROLES`), `PRODUCT_TYPES`, `ORDER_TYPES`, and currency formatters
- `@fleetcart/validation` — Zod schemas shared across frontends and API
- `@fleetcart/api-client` — Axios client factory with token refresh
