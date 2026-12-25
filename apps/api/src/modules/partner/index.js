import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '@fleetcart/shared';
import { prisma } from '../../database/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { wrap } from '../../utils/asyncHandler.js';
import { claimOrderAtomic } from '../../utils/atomic.js';
import { parsePagination } from '../../utils/pagination.js';
import { sendExpoPush } from '../../utils/push.js';
import { toPublicPartner } from './auth.service.js';

const router = Router();
router.use(authenticate, requireRole(ROLES.DELIVERY_PARTNER));

const idParams = z.object({ id: z.string().uuid('Invalid id') });
const orderIdParams = z.object({ orderId: z.string().uuid('Invalid orderId') });

async function requirePartner(req) {
  const partner = await prisma.deliveryPartner.findUnique({ where: { id: req.auth.userId } });
  if (!partner || !partner.isActive) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Partner account not found or inactive');
  }
  return partner;
}

router.get('/me', wrap(async (req, res) => {
  const partner = await requirePartner(req);
  res.json({ success: true, data: { user: toPublicPartner(partner) } });
}));

const statusSchema = z.object({
  isOnline: z.boolean().optional(),
  currentLat: z.coerce.number().min(-90).max(90).optional(),
  currentLng: z.coerce.number().min(-180).max(180).optional(),
  pushToken: z.string().min(10).max(255).optional(),
});

async function handleStatusUpdate(req, res) {
  const partner = await requirePartner(req);
  if (req.body.isOnline === true && !partner.isApproved) {
    throw new ApiError(403, 'PARTNER_NOT_APPROVED', 'Your account is pending Owner approval before going online');
  }
  const updated = await prisma.deliveryPartner.update({
    where: { id: partner.id },
    data: {
      ...(typeof req.body.isOnline === 'boolean' ? { isOnline: req.body.isOnline } : {}),
      ...(req.body.currentLat != null ? { currentLat: req.body.currentLat } : {}),
      ...(req.body.currentLng != null ? { currentLng: req.body.currentLng } : {}),
      ...(req.body.currentLat != null || req.body.currentLng != null ? { lastLocationAt: new Date() } : {}),
      ...(req.body.pushToken ? { pushToken: req.body.pushToken } : {}),
    },
  });
  res.json({ success: true, data: { user: toPublicPartner(updated) } });
}

router.patch('/status', validate({ body: statusSchema }), wrap(handleStatusUpdate));
router.patch('/location', validate({ body: statusSchema }), wrap(handleStatusUpdate));

// Pending dispatch pings + currently active order
router.get('/offers', wrap(async (req, res) => {
  const partner = await requirePartner(req);
  const now = new Date();

  const [pings, activeOrder] = await Promise.all([
    prisma.orderDispatch.findMany({
      where: {
        partnerId: partner.id,
        status: 'PINGED',
        expiresAt: { gt: now },
        order: { partnerId: null, status: { in: ['CONFIRMED', 'PREPARING'] } },
      },
      include: {
        order: {
          include: {
            kitchen: { select: { id: true, name: true, addressLine: true, city: true, latitude: true, longitude: true, phone: true } },
            customer: { select: { fullName: true, phone: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.coOrder.findFirst({
      where: {
        partnerId: partner.id,
        status: { in: ['CONFIRMED', 'PREPARING', 'PICKED_UP', 'OUT_FOR_DELIVERY'] },
      },
      include: {
        kitchen: { select: { id: true, name: true, addressLine: true, city: true, latitude: true, longitude: true, phone: true } },
        customer: { select: { fullName: true, phone: true } },
      },
      orderBy: { acceptedAt: 'desc' },
    }),
  ]);

  res.json({
    success: true,
    data: {
      activeOrder,
      offers: pings.map((p) => ({
        dispatchId: p.id,
        orderId: p.orderId,
        distanceKm: p.distanceKm,
        expiresAt: p.expiresAt,
        payoutAmount: Number(p.order.partnerPayoutAmount || 35),
        totalAmount: Number(p.order.totalAmount),
        paymentMethod: p.order.paymentMethod,
        deliveryAddress: p.order.deliveryAddress,
        deliveryLat: p.order.deliveryLat,
        deliveryLng: p.order.deliveryLng,
        kitchen: p.order.kitchen,
        customer: p.order.customer,
      })),
    },
  });
}));

// Atomic claim: UPDATE ... WHERE partnerId IS NULL
router.post('/offers/:orderId/accept', validate({ params: orderIdParams }), wrap(async (req, res) => {
  const partner = await requirePartner(req);
  if (!partner.isApproved) {
    throw new ApiError(403, 'PARTNER_NOT_APPROVED', 'Account must be approved by Owner to accept orders');
  }

  const order = await prisma.$transaction(async (tx) => claimOrderAtomic(tx, {
    orderId: req.params.orderId,
    partnerId: partner.id,
  }));

  const [customer] = await Promise.all([
    prisma.csUser.findUnique({ where: { id: order.customerId }, select: { pushToken: true } }),
    prisma.coNotification.create({
      data: {
        customerId: order.customerId,
        orderId: order.id,
        title: 'Partner Assigned',
        message: `${partner.fullName} (${partner.vehicleType || 'Bike'}) is heading to pick up your order #${order.id.slice(0, 8)}.`,
      },
    }),
  ]);
  if (customer?.pushToken) {
    sendExpoPush(customer.pushToken, {
      title: 'Delivery Partner Assigned',
      body: `${partner.fullName} is heading to pick up your order.`,
      data: { orderId: order.id },
    });
  }

  res.json({ success: true, data: order });
}));

router.post('/offers/:orderId/reject', validate({ params: orderIdParams }), wrap(async (req, res) => {
  const partner = await requirePartner(req);
  await prisma.orderDispatch.updateMany({
    where: { orderId: req.params.orderId, partnerId: partner.id, status: 'PINGED' },
    data: { status: 'REJECTED' },
  });
  res.json({ success: true });
}));

const stageSchema = z.object({
  stage: z.enum(['PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED']),
  deliveryOtp: z.string().trim().optional(),
});

router.patch('/orders/:id/stage', validate({ params: idParams, body: stageSchema }), wrap(async (req, res) => {
  const partner = await requirePartner(req);
  const existing = await prisma.coOrder.findFirst({
    where: { id: req.params.id, partnerId: partner.id },
    include: { kitchen: { select: { commissionPct: true } } },
  });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Assigned order not found');

  const { stage, deliveryOtp } = req.body;

  if (stage === 'DELIVERED') {
    if (existing.deliveryOtp && deliveryOtp !== existing.deliveryOtp) {
      throw new ApiError(400, 'INVALID_OTP', 'Invalid delivery OTP. Ask the customer for the 4-digit OTP.');
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const order = await tx.coOrder.update({
      where: { id: existing.id },
      data: {
        status: stage,
        ...(stage === 'PICKED_UP' ? { pickedUpAt: now } : {}),
        ...(stage === 'OUT_FOR_DELIVERY' ? { outForDeliveryAt: now } : {}),
        ...(stage === 'DELIVERED' ? { deliveredAt: now } : {}),
      },
    });

    if (stage === 'DELIVERED') {
      await tx.deliveryPartner.update({
        where: { id: partner.id },
        data: { isBusy: false },
      });

      // Mark COD payment as PAID on delivery
      await tx.coPayment.updateMany({
        where: { orderId: existing.id, method: 'COD', status: 'PENDING' },
        data: { status: 'PAID', paidAt: now },
      });

      // Credit BranchLedger (idempotent upsert by orderId)
      const gross = Number(existing.totalAmount);
      const commPct = Number(existing.ownerCommissionPct || existing.kitchen?.commissionPct || 15);
      const commAmt = Number(existing.ownerCommissionAmount || ((gross * commPct) / 100).toFixed(2));
      const branchNet = Number(existing.branchNetAmount || (gross - commAmt).toFixed(2));

      await tx.branchLedger.upsert({
        where: { orderId: existing.id },
        update: {},
        create: {
          businessId: existing.businessId,
          kitchenId: existing.kitchenId,
          orderId: existing.id,
          grossAmount: gross,
          commissionPct: commPct,
          commissionAmount: commAmt,
          netAmount: branchNet,
          status: 'PENDING',
        },
      });

      // Credit PartnerLedger (idempotent upsert by orderId)
      const partnerPayout = Number(existing.partnerPayoutAmount || Math.max(35, Number(existing.deliveryCharge || 0)));
      await tx.partnerLedger.upsert({
        where: { orderId: existing.id },
        update: {},
        create: {
          businessId: existing.businessId,
          partnerId: partner.id,
          orderId: existing.id,
          payoutAmount: partnerPayout,
          status: 'PENDING',
        },
      });
    }

    return order;
  });

  // Notify customer
  const titles = {
    PICKED_UP: ['Order Picked Up', 'Your delivery partner has picked up your order!'],
    OUT_FOR_DELIVERY: ['Out for Delivery', 'Your delivery partner is on the way to you.'],
    DELIVERED: ['Order Delivered', 'Your order has been delivered. Enjoy!'],
  };
  const msg = titles[stage];
  if (msg) {
    const [, customer] = await Promise.all([
      prisma.coNotification.create({
        data: { customerId: existing.customerId, orderId: existing.id, title: msg[0], message: `${msg[1]} (Order #${existing.id.slice(0, 8)})` },
      }),
      prisma.csUser.findUnique({ where: { id: existing.customerId }, select: { pushToken: true } }),
    ]);
    if (customer?.pushToken) {
      sendExpoPush(customer.pushToken, { title: msg[0], body: msg[1], data: { orderId: existing.id } });
    }
  }

  res.json({ success: true, data: updated });
}));

router.get('/wallet', wrap(async (req, res) => {
  const partner = await requirePartner(req);
  const { skip, take, meta } = parsePagination(req.query, 30);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [entries, total, todayAgg, totalAgg, pendingAgg, paidAgg, batches] = await Promise.all([
    prisma.partnerLedger.findMany({
      where: { partnerId: partner.id },
      include: {
        order: { select: { id: true, deliveryAddress: true, deliveredAt: true, kitchen: { select: { name: true } } } },
        payoutBatch: { select: { id: true, utrReference: true, paidAt: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.partnerLedger.count({ where: { partnerId: partner.id } }),
    prisma.partnerLedger.aggregate({
      where: { partnerId: partner.id, createdAt: { gte: startOfToday } },
      _sum: { payoutAmount: true },
      _count: { id: true },
    }),
    prisma.partnerLedger.aggregate({
      where: { partnerId: partner.id },
      _sum: { payoutAmount: true },
      _count: { id: true },
    }),
    prisma.partnerLedger.aggregate({
      where: { partnerId: partner.id, status: 'PENDING' },
      _sum: { payoutAmount: true },
    }),
    prisma.partnerLedger.aggregate({
      where: { partnerId: partner.id, status: 'PAID' },
      _sum: { payoutAmount: true },
    }),
    prisma.payoutBatch.findMany({
      where: { targetType: 'PARTNER', targetId: partner.id },
      orderBy: { paidAt: 'desc' },
      take: 20,
    }),
  ]);

  res.json({
    success: true,
    data: {
      todayTrips: todayAgg._count.id,
      todayEarnings: Number(todayAgg._sum.payoutAmount ?? 0),
      totalTrips: totalAgg._count.id,
      totalEarnings: Number(totalAgg._sum.payoutAmount ?? 0),
      unsettledBalance: Number(pendingAgg._sum.payoutAmount ?? 0),
      settledBalance: Number(paidAgg._sum.payoutAmount ?? 0),
      trips: entries,
      payoutHistory: batches,
    },
    pagination: meta(total),
  });
}));

export default router;
