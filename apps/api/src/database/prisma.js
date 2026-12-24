import { PrismaClient } from '@prisma/client';

/** Single shared Prisma client. Only the backend ever talks to PostgreSQL. */
export const prisma = new PrismaClient();
