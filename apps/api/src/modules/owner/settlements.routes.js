import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { wrap } from '../../utils/asyncHandler.js';
import { audit } from '../../utils/audit.js';
import { parsePagination } from '../../utils/pagination.js';

const router = Router();

router.get('/accounts/summary', wrap(async (req, res) => {
  const { businessId } = req.auth;

  const [ordersAgg, branches, branchLedgers, partners, partnerLedgers, recentBatches] = await Promise.all([
    prisma.coOrder.aggregate({
      where: { businessId, status: { not: 'CANCELLED' } },
      _sum: {
        totalAmount: true,
        ownerCommissionAmount: true,
        branchNetAmount: true,
        partnerPayoutAmount: true,
      },
      _count: { id: true },
    }),
    prisma.kcKitchen.findMany({
      where: { businessId },
      select: { id: true, name: true, code: true, commissionPct: true },
      orderBy: { name: 'asc' },
    }),
    prisma.branchLedger.findMany({
      where: { businessId },
      select: { kitchenId: true, grossAmount: true, commissionAmount: true, netAmount: true, status: true },
    }),
    prisma.deliveryPartner.findMany({
      where: { businessId },
      select: { id: true, fullName: true, phone: true, isApproved: true, isOnline: true },
      orderBy: { fullName: 'asc' },
    }),
    prisma.partnerLedger.findMany({
      where: { businessId },
      select: { partnerId: true, payoutAmount: true, status: true },
    }),
    prisma.payoutBatch.findMany({
      where: { businessId },
      orderBy: { paidAt: 'desc' },
      take: 30,
    }),
  ]);

  const branchStats = new Map(branches.map((b) => [b.id, {
    kitchenId: b.id,
    name: b.name,
    code: b.code,
    commissionPct: Number(b.commissionPct),
    grossAmount: 0,
    commissionAmount: 0,
    netAmount: 0,
    pendingAmount: 0,
    paidAmount: 0,
  }]));

  let branchPayableTotal = 0;
  let branchPaidTotal = 0;
  let branchPendingTotal = 0;
  let ledgerCommissionTotal = 0;

  for (const row of branchLedgers) {
    const gross = Number(row.grossAmount);
    const comm = Number(row.commissionAmount);
    const net = Number(row.netAmount);
    ledgerCommissionTotal += comm;
    branchPayableTotal += net;
    if (row.status === 'PAID') branchPaidTotal += net;
    else branchPendingTotal += net;

    const stat = branchStats.get(row.kitchenId);
    if (stat) {
      stat.grossAmount += gross;
      stat.commissionAmount += comm;
      stat.netAmount += net;
      if (row.status === 'PAID') stat.paidAmount += net;
      else stat.pendingAmount += net;
    }
  }

  const partnerStats = new Map(partners.map((p) => [p.id, {
    partnerId: p.id,
    fullName: p.fullName,
    phone: p.phone,
    isApproved: p.isApproved,
    isOnline: p.isOnline,
    totalEarned: 0,
    pendingAmount: 0,
    paidAmount: 0,
  }]));

  let partnerPayableTotal = 0;
  let partnerPaidTotal = 0;
  let partnerPendingTotal = 0;

  for (const row of partnerLedgers) {
    const amt = Number(row.payoutAmount);
    partnerPayableTotal += amt;
    if (row.status === 'PAID') partnerPaidTotal += amt;
    else partnerPendingTotal += amt;

    const stat = partnerStats.get(row.partnerId);
    if (stat) {
      stat.totalEarned += amt;
      if (row.status === 'PAID') stat.paidAmount += amt;
      else stat.pendingAmount += amt;
    }
  }

  res.json({
    success: true,
    data: {
      totalOrders: ordersAgg._count.id,
      grossSales: Number(ordersAgg._sum.totalAmount ?? 0),
      ownerCommissionEarned: Math.max(Number(ordersAgg._sum.ownerCommissionAmount ?? 0), ledgerCommissionTotal),
      branchPayableTotal,
      branchPaidTotal,
      branchPendingTotal,
      partnerPayableTotal,
      partnerPaidTotal,
      partnerPendingTotal,
      branches: [...branchStats.values()],
      partners: [...partnerStats.values()],
      recentBatches,
    },
  });
}));

const payoutSchema = z.object({
  targetType: z.enum(['BRANCH', 'PARTNER']),
  targetId: z.string().uuid(),
  utrReference: z.string().trim().min(3, 'UTR / transaction reference is required').max(100),
  notes: z.string().trim().max(300).optional(),
});

router.post('/accounts/payouts', validate({ body: payoutSchema }), wrap(async (req, res) => {
  const { businessId } = req.auth;
  const { targetType, targetId, utrReference, notes } = req.body;

  const batch = await prisma.$transaction(async (tx) => {
    if (targetType === 'BRANCH') {
      const pending = await tx.branchLedger.findMany({
        where: { businessId, kitchenId: targetId, status: 'PENDING' },
      });
      if (!pending.length) throw new ApiError(400, 'NOTHING_TO_SETTLE', 'No pending balance for this branch');
      const totalAmount = pending.reduce((sum, r) => sum + Number(r.netAmount), 0);
      const created = await tx.payoutBatch.create({
        data: { businessId, targetType, targetId, totalAmount, utrReference, notes },
      });
      await tx.branchLedger.updateMany({
        where: { id: { in: pending.map((p) => p.id) } },
        data: { status: 'PAID', payoutBatchId: created.id, settledAt: new Date() },
      });
      return created;
    }

    const pending = await tx.partnerLedger.findMany({
      where: { businessId, partnerId: targetId, status: 'PENDING' },
    });
    if (!pending.length) throw new ApiError(400, 'NOTHING_TO_SETTLE', 'No pending balance for this partner');
    const totalAmount = pending.reduce((sum, r) => sum + Number(r.payoutAmount), 0);
    const created = await tx.payoutBatch.create({
      data: { businessId, targetType, targetId, totalAmount, utrReference, notes },
    });
    await tx.partnerLedger.updateMany({
      where: { id: { in: pending.map((p) => p.id) } },
      data: { status: 'PAID', payoutBatchId: created.id, settledAt: new Date() },
    });
    return created;
  });

  await audit(req, 'CREATE', 'payout_batch', batch.id, { targetType, targetId, utrReference });
  res.status(201).json({ success: true, data: batch });
}));

router.get('/partners', wrap(async (req, res) => {
  const { businessId } = req.auth;
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const { skip, take, meta } = parsePagination(req.query, 50);
  const where = {
    businessId,
    ...(q ? {
      OR: [
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { vehicleNumber: { contains: q, mode: 'insensitive' } },
      ],
    } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.deliveryPartner.findMany({
      where,
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        isApproved: true,
        isActive: true,
        isOnline: true,
        isBusy: true,
        vehicleType: true,
        vehicleNumber: true,
        licenseNumber: true,
        acceptedTermsAt: true,
        lastLocationAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.deliveryPartner.count({ where }),
  ]);
  res.json({ success: true, data: rows, pagination: meta(total) });
}));

router.patch('/partners/:id', validate({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({ isApproved: z.boolean().optional(), isActive: z.boolean().optional() }),
}), wrap(async (req, res) => {
  const { businessId } = req.auth;
  const existing = await prisma.deliveryPartner.findFirst({ where: { id: req.params.id, businessId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Delivery partner not found');
  const updated = await prisma.deliveryPartner.update({
    where: { id: existing.id },
    data: req.body,
    select: {
      id: true, email: true, fullName: true, phone: true, isApproved: true, isActive: true, isOnline: true, vehicleType: true, vehicleNumber: true,
    },
  });
  await audit(req, 'UPDATE', 'delivery_partner', updated.id, req.body);
  res.json({ success: true, data: updated });
}));

export default router;
