# FleetCart

Multi-branch B2C + B2B marketplace, branch management, and live delivery dispatch platform (JavaScript-only npm-workspaces monorepo).

## Architecture & Workspace Layout

```text
apps/
  api/               # Express + Prisma + PostgreSQL REST API (http://localhost:4000/api/v1)
  owner-web/         # Owner Web Portal (branches, commission %, partner approvals, payouts)
  branch-web/        # Branch Web Portal (products, combos, images, orders, branch wallet)
  customer-mobile/   # Customer Expo App (B2C + B2B pricing, unified search, live tracking)
  partner-mobile/    # Delivery Partner Expo App (duty toggle, GPS heartbeat, atomic claim, OTP)
packages/
  shared/            # Shared roles, constants, currency formatters
  validation/        # Shared Zod schemas
  api-client/        # Shared Axios client factory
database/
  prisma/            # schema.prisma, migrations/, seed.js
```

## 1. Setup

> On Windows PowerShell with restricted script execution policy, use `npm.cmd` and `npx.cmd`.

```bash
# 1. Install dependencies across all workspaces
npm install

# 2. Configure environment files
copy apps\api\.env.example apps\api\.env
copy apps\owner-web\.env.example apps\owner-web\.env
copy apps\branch-web\.env.example apps\branch-web\.env
copy apps\customer-mobile\.env.example apps\customer-mobile\.env
copy apps\partner-mobile\.env.example apps\partner-mobile\.env

# 3. Edit apps\api\.env with your PostgreSQL DATABASE_URL and JWT secrets, then:
npm run db:generate
npm run db:migrate
npm run db:seed
```

### Default Owner / Admin Credentials
- **Where configured**: `database/prisma/seed.js` (can be overridden with `SEED_OWNER_EMAIL` and `SEED_OWNER_PASSWORD` env vars before running `npm run db:seed`)
- **Email**: `suparadmin@gmail.com`
- **Password**: `12345678`

## 2. Run Locally (5 Terminals)

```bash
# Terminal 1 — Backend API (http://localhost:4000/api/v1/health)
npm run dev:api

# Terminal 2 — Owner Web Portal (http://localhost:5173)
npm run dev:owner

# Terminal 3 — Branch Web Portal (http://localhost:5174)
npm run dev:branch

# Terminal 4 — Customer Mobile App (Expo)
npm run dev:mobile

# Terminal 5 — Delivery Partner Mobile App (Expo)
npm run dev:partner
```

## 3. Owner Portal Functionality Checklist (`apps/owner-web`)

- [x] **Owner Auth**: Sign in at `/login` (`POST /api/v1/owner/auth/login`)
- [x] **Dashboard (`/`)**: Total/Active Branches, Total Customers & Orders, Branch-Wise Sales & Quick Actions
- [x] **Branches (`/branches`)**: Create/edit/deactivate branches with `commissionPct` (Owner %), `latitude` / `longitude`, `deliveryRadiusKm`, `supportsB2C` / `supportsB2B`, and `imageUrl`
- [x] **Branch Logins (`/branch-staff`)**: Create Manager/Staff logins and assign them to specific branches
- [x] **Accounts & Payouts (`/accounts`)**:
  - [x] Gross Sales, Owner Commission Earned, Branch Payable, and Partner Payable summary
  - [x] Approve / unapprove registered Delivery Partners (`PATCH /api/v1/owner/partners/:id`)
  - [x] Settle Branch & Partner pending payouts as **PAID** with UTR reference (`POST /api/v1/owner/accounts/payouts`)
  - [x] View Recent Payout Batches history
- [x] **Customers (`/customers`)**: Search and filter customers across all branches
- [x] **Orders (`/orders`)**: Filter and inspect orders across all branches and stages
- [x] **Business Settings (`/business-settings`)**: Manage business name, legal name, timezone, and currency

## 4. End-to-End Platform Flow

1. **Owner Portal (`apps/owner-web`)**:
   - Create **Branches** with `commissionPct` (Owner %), `latitude` / `longitude`, `deliveryRadiusKm`, and `supportsB2C` / `supportsB2B` toggles.
   - Create **Branch Logins** and assign them to branches.
   - Approve newly registered Delivery Partners under **Accounts & Payouts**.
2. **Branch Portal (`apps/branch-web`)**:
   - Create **Dynamic Products** (`MEAL`, `GROCERY`, `SUPPLEMENT`, `B2B_BULK`, `COMBO`), upload images (`/uploads/image`), set B2C + B2B bulk pricing (`b2bPrice`, `b2bMinQty`), custom attributes, and `isTrending`.
   - Build **Combos** bundling existing branch products.
3. **Customer App (`apps/customer-mobile`)**:
   - Switch between **Retail (B2C)** and **Bulk (B2B)** modes, search across product names and branch names, and place orders (stock is deducted atomically).
4. **Branch Accept → Partner Dispatch**:
   - When the Branch marks an order `CONFIRMED` or `PREPARING`, the API generates a 4-digit `deliveryOtp` and pings nearby online Delivery Partners within `deliveryRadiusKm` (`OrderDispatch`).
5. **Delivery Partner App (`apps/partner-mobile`)**:
   - Partner goes **ONLINE** (sends GPS heartbeat to `PATCH /partner/location`), receives incoming pings, and claims an order atomically (`POST /partner/offers/:orderId/accept` using `WHERE partnerId IS NULL`).
   - Partner advances stages (`PICKED_UP` → `OUT_FOR_DELIVERY` → `DELIVERED` with `deliveryOtp`). On `DELIVERED`, `BranchLedger` and `PartnerLedger` are credited atomically.
6. **Settlements (`apps/owner-web` → Accounts & Payouts)**:
   - Owner reviews Gross Sales, Owner Commission, Branch Pending Payable, and Partner Pending Payable, and marks payouts **PAID** with a UTR reference.

## 4. Verification & Concurrency Tests

```bash
# Lint all workspaces & mobile apps
npm run lint
npm run lint --prefix apps/customer-mobile
npm run lint --prefix apps/partner-mobile

# Production build for web portals
npm run build

# Concurrency test (10 parallel orders on stock=1 + 2 partners claiming 1 order)
npm run test:concurrency -w apps/api
```

## 5. Cloud Deployment

- **Database**: Neon PostgreSQL (pooled `DATABASE_URL`) → `npx prisma migrate deploy`
- **API**: Render Web Service (`apps/api`, `npm start`)
- **Web Portals**: Vercel (`apps/owner-web` and `apps/branch-web`, SPA `vercel.json` included)
- **Mobile APKs**: EAS Build (`apps/customer-mobile/eas.json` and `apps/partner-mobile/eas.json`)
