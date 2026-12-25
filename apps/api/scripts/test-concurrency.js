import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { app } from '../src/app.js';
import { prisma } from '../src/database/prisma.js';
import { signCustomerTokens } from '../src/modules/customer/auth.service.js';
import { signPartnerTokens } from '../src/modules/partner/auth.service.js';

async function run() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const suffix = crypto.randomBytes(4).toString('hex');
  const createdIds = { businessId: null, kitchenId: null, customerId: null, productId: null, partnerIds: [], orderIds: [] };

  try {
    const business = await prisma.owBusiness.create({
      data: { name: `Concurrency Biz ${suffix}` },
    });
    createdIds.businessId = business.id;

    const kitchen = await prisma.kcKitchen.create({
      data: {
        businessId: business.id,
        name: `Test Branch ${suffix}`,
        code: `TST-${suffix.toUpperCase()}`,
        commissionPct: 15,
      },
    });
    createdIds.kitchenId = kitchen.id;

    const customer = await prisma.csUser.create({
      data: {
        businessId: business.id,
        kitchenId: kitchen.id,
        email: `cust-${suffix}@test.local`,
        fullName: 'Concurrency Customer',
      },
    });
    createdIds.customerId = customer.id;
    const custToken = signCustomerTokens(customer).accessToken;

    const product = await prisma.coMeal.create({
      data: {
        businessId: business.id,
        kitchenId: kitchen.id,
        name: `Last Item ${suffix}`,
        basePrice: 100,
        stockQty: 1,
        isSoldOut: false,
        isActive: true,
      },
    });
    createdIds.productId = product.id;

    // 1. Concurrent Stock Deduction: 10 parallel requests on stockQty = 1
    console.log('Running Test 1: 10 parallel orders for stockQty = 1...');
    const orderReqs = Array.from({ length: 10 }, () =>
      fetch(`${baseUrl}/customer/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${custToken}`,
        },
        body: JSON.stringify({
          orderType: 'B2C',
          deliveryAddress: '123 Test Street, Pune',
          paymentMethod: 'COD',
          items: [{ productId: product.id, quantity: 1 }],
        }),
      }).then(async (r) => ({ status: r.status, body: await r.json() })),
    );

    const orderResults = await Promise.all(orderReqs);
    const successes = orderResults.filter((r) => r.status === 201);
    const conflicts = orderResults.filter((r) => r.status === 409);

    for (const s of successes) {
      for (const o of s.body.data ?? []) createdIds.orderIds.push(o.id);
    }

    assert.equal(successes.length, 1, `Expected exactly 1 winning order, got ${successes.length}`);
    assert.equal(conflicts.length, 9, `Expected 9 409 conflicts, got ${conflicts.length}`);

    const updatedProduct = await prisma.coMeal.findUnique({ where: { id: product.id } });
    assert.equal(updatedProduct.stockQty, 0, 'Stock must be 0 and never negative');
    assert.equal(updatedProduct.isSoldOut, true, 'Product must be marked sold out');
    console.log('PASS Test 1: 1 succeeded, 9 rejected with 409, stockQty = 0');

    // 2. Concurrent Partner Claim: 2 partners accepting same order simultaneously
    console.log('Running Test 2: 2 partners simultaneously claiming same order...');
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const [p1, p2] = await Promise.all([
      prisma.deliveryPartner.create({
        data: { businessId: business.id, email: `p1-${suffix}@test.local`, passwordHash, fullName: 'Partner 1', isApproved: true, isOnline: true },
      }),
      prisma.deliveryPartner.create({
        data: { businessId: business.id, email: `p2-${suffix}@test.local`, passwordHash, fullName: 'Partner 2', isApproved: true, isOnline: true },
      }),
    ]);
    createdIds.partnerIds.push(p1.id, p2.id);

    const claimOrder = await prisma.coOrder.create({
      data: {
        businessId: business.id,
        kitchenId: kitchen.id,
        customerId: customer.id,
        status: 'CONFIRMED',
        totalAmount: 150,
        deliveryAddress: '456 Claim Ave',
      },
    });
    createdIds.orderIds.push(claimOrder.id);

    const t1 = signPartnerTokens(p1).accessToken;
    const t2 = signPartnerTokens(p2).accessToken;

    const claimResults = await Promise.all([t1, t2].map((tok) =>
      fetch(`${baseUrl}/partner/offers/${claimOrder.id}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tok}` },
      }).then(async (r) => ({ status: r.status, body: await r.json() })),
    ));

    const claimWins = claimResults.filter((r) => r.status === 200);
    const claimLosses = claimResults.filter((r) => r.status === 409);

    assert.equal(claimWins.length, 1, `Expected 1 partner claim winner, got ${claimWins.length}`);
    assert.equal(claimLosses.length, 1, `Expected 1 partner claim 409 conflict, got ${claimLosses.length}`);

    const claimed = await prisma.coOrder.findUnique({ where: { id: claimOrder.id } });
    assert.ok([p1.id, p2.id].includes(claimed.partnerId), 'Order must have exactly one winning partnerId');
    console.log('PASS Test 2: 1 partner claimed, 1 rejected with 409 Conflict');
  } finally {
    // Cleanup temporary test records
    if (createdIds.orderIds.length) {
      await prisma.coOrder.deleteMany({ where: { id: { in: createdIds.orderIds } } });
    }
    if (createdIds.partnerIds.length) {
      await prisma.deliveryPartner.deleteMany({ where: { id: { in: createdIds.partnerIds } } });
    }
    if (createdIds.productId) {
      await prisma.coMeal.deleteMany({ where: { id: createdIds.productId } });
    }
    if (createdIds.customerId) {
      await prisma.csUser.deleteMany({ where: { id: createdIds.customerId } });
    }
    if (createdIds.kitchenId) {
      await prisma.kcKitchen.deleteMany({ where: { id: createdIds.kitchenId } });
    }
    if (createdIds.businessId) {
      await prisma.owBusiness.deleteMany({ where: { id: createdIds.businessId } });
    }
    server.close();
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Concurrency test failed:', err);
  process.exit(1);
});
