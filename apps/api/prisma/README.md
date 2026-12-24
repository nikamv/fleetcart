The Prisma schema lives in `database/prisma/schema.prisma` (single source of truth for the shared database).
`apps/api/package.json` points Prisma at it via the `prisma.schema` setting.
