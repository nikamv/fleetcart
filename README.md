# fleetcart

Fitness-focused meal planning and cloud kitchen platform. JavaScript only (no TypeScript). npm-workspaces monorepo.

**Status:** Phase 1 foundation. The API has a health endpoint and auth namespaces (login returns 501). The Owner dashboard is a layout with sample data (clearly labelled). Kitchen and Customer apps are not started.

## Stack
- Owner Web: React, Vite, Tailwind CSS, React Router, Axios, TanStack Query, React Hook Form, Zod, Lucide
- API: Node.js, Express, Prisma, PostgreSQL, JWT, bcrypt, Zod
- Mobile (Phase 3): Expo, React Native, React Navigation

## Layout
`apps/{api,owner-web,kitchen-web,customer-mobile}`, `packages/{shared,validation,api-client}`, `database/prisma`, `docs/`.

## Setup
```
npm install
copy apps\api\.env.example apps\api\.env      # edit values
copy apps\owner-web\.env.example apps\owner-web\.env
npm run db:generate
npm run db:migrate     # needs a running PostgreSQL
```
On Windows PowerShell with restricted policy use `npm.cmd`.

## Development
```
npm run dev:api        # http://localhost:4000/api/v1/health
npm run dev:owner      # http://localhost:5173
npm run lint
npm run build
```

## Docs
See `docs/architecture`, `docs/database`, `docs/api`.
