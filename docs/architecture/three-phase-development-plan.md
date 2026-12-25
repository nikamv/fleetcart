# FleetCart 5-Phase Development Plan

All 5 phases are implemented and verified in JavaScript-only workspaces.

## Phase 1 — Database Schema, Optimization & Core API (Done)
- Extended `database/prisma/schema.prisma` with Branch fields (`commissionPct`, `latitude`, `longitude`, `deliveryRadiusKm`, `supportsB2B`, `supportsB2C`, `imageUrl`, `ratingAvg`), dynamic Product fields (`productType`, `images`, `attributes`, `b2bPrice`, `b2bMinQty`, `isB2BOnly`, `isCombo`, `isTrending`, `orderCount`), `ComboItem`, `DeliveryPartner`, `OrderDispatch`, `BranchLedger`, `PartnerLedger`, and `PayoutBatch`.
- Added composite indexes and `pg_trgm` GIN indexes on `co_meals(name)` and `kc_kitchens(name)`.
- Added `compression()`, `express-rate-limit`, `parsePagination` (max 50), atomic stock/claim helpers, and `/api/v1/uploads/image` (Cloudinary or local `/uploads` fallback).

## Phase 2 — Owner Web Portal & Branch Web Portal (Done)
- **Owner Web (`apps/owner-web`)**: Branch form with commission %, coordinates, radius, B2B/B2C toggles; **Accounts & Payouts** page for Gross Sales, Owner Commission, Branch/Partner payables, partner approval toggles, and UTR payout settlements.
- **Branch Web (`apps/branch-web`)**: Dynamic Product Builder (`MEAL`, `GROCERY`, `SUPPLEMENT`, `B2B_BULK`, `COMBO`), image upload/URLs, custom attributes, B2C + B2B pricing, Combo Builder, order accept → async nearby partner dispatch (`OrderDispatch`), and Branch Wallet & Ledger page.

## Phase 3 — Customer Mobile App (Done)
- **Customer API & `apps/customer-mobile`**: Paginated unified search (`?q=` matching product or branch name, `?type=`, `?branchId=`, `?trending=true`), B2C/B2B mode switcher enforcing `b2bMinQty` and `b2bPrice`, Offers/Trending/Combos carousels, atomic stock deduction, and live Delivery Partner + OTP tracking on `OrdersScreen`.

## Phase 4 — Delivery Partner Mobile App (Done)
- **Partner API & `apps/partner-mobile`**: Partner registration/login + Owner approval gate, Online/Offline duty toggle, 15s GPS heartbeat (`PATCH /partner/location`), incoming dispatch pings with atomic `POST /partner/offers/:orderId/accept`, stage progression (`PICKED_UP` → `OUT_FOR_DELIVERY` → `DELIVERED` with OTP check) crediting `BranchLedger` & `PartnerLedger`, and Partner Wallet.

## Phase 5 — Concurrency Testing & Cloud Deployment (Done)
- Added `apps/api/scripts/test-concurrency.js` (`npm run test:concurrency -w apps/api`) verifying 10 parallel orders on `stockQty = 1` (1 win, 9 × `409`) and 2 partners claiming 1 order (1 win, 1 × `409`).
- Configured `.env.example`, `vercel.json` SPA rewrites for `owner-web` and `branch-web`, and `eas.json` APK profiles for `customer-mobile` and `partner-mobile`.
