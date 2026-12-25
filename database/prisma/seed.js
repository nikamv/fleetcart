// Seeds a development Owner account. Override with SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD.
// The defaults are for LOCAL DEVELOPMENT ONLY - change them before any real deployment.
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const email = (process.env.SEED_OWNER_EMAIL ?? 'suparadmin@gmail.com').toLowerCase();
const password = process.env.SEED_OWNER_PASSWORD ?? '12345678';

async function main() {
  const passwordHash = await bcrypt.hash(password, 12);

  // If legacy admin@gmail.com exists and target email doesn't, migrate it in-place
  const legacy = email !== 'admin@gmail.com'
    ? await prisma.owUser.findUnique({ where: { email: 'admin@gmail.com' } })
    : null;
  const existing = await prisma.owUser.findUnique({ where: { email } });

  if (existing) {
    await prisma.owUser.update({
      where: { id: existing.id },
      data: { passwordHash },
    });
    await prisma.owProfile.updateMany({
      where: { userId: existing.id },
      data: { fullName: 'FleetCart Owner' },
    });
    await prisma.owBusiness.update({
      where: { id: existing.businessId },
      data: { name: 'FleetCart' },
    });
    console.log(`Updated owner ${email}`);
    return;
  }

  if (legacy) {
    await prisma.owUser.update({
      where: { id: legacy.id },
      data: { email, passwordHash },
    });
    await prisma.owProfile.updateMany({
      where: { userId: legacy.id },
      data: { fullName: 'FleetCart Owner' },
    });
    await prisma.owBusiness.update({
      where: { id: legacy.businessId },
      data: { name: 'FleetCart' },
    });
    console.log(`Migrated owner to ${email}`);
    return;
  }

  const business = await prisma.owBusiness.create({
    data: { name: 'FleetCart', settings: { create: {} } },
  });
  await prisma.owUser.create({
    data: {
      businessId: business.id,
      email,
      passwordHash,
      profile: { create: { fullName: 'FleetCart Owner' } },
    },
  });
  console.log(`Created owner ${email}`);
}

main().finally(() => prisma.$disconnect());