// Seeds a development Owner account. Override with SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD.
// The defaults are for LOCAL DEVELOPMENT ONLY - change them before any real deployment.
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const email = (process.env.SEED_OWNER_EMAIL ?? 'admin@gmail.com').toLowerCase();
const password = process.env.SEED_OWNER_PASSWORD ?? 'Admin@2000';

async function main() {
  const existing = await prisma.owUser.findUnique({ where: { email } });
  if (existing) {
    console.log(`Owner ${email} already exists; nothing to do.`);
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const business = await prisma.owBusiness.create({
    data: { name: 'GYMFUEL', settings: { create: {} } },
  });
  await prisma.owUser.create({
    data: {
      businessId: business.id,
      email,
      passwordHash,
      profile: { create: { fullName: 'GYMFUEL Owner' } },
    },
  });
  console.log(`Created owner ${email}`);
}

main().finally(() => prisma.$disconnect());