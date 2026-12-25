import { Router } from 'express';
import { prisma } from '../../database/prisma.js';
import { wrap } from '../../utils/asyncHandler.js';

const router = Router();

router.get('/dashboard', wrap(async (req, res) => {
  const { businessId } = req.auth;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [totalKitchens, activeKitchens, totalMeals, activeMeals, activePlans, customers, orders, kitchens, todayOrdersByK, totalOrdersByK, ledgerByK] =
    await Promise.all([
      prisma.kcKitchen.count({ where: { businessId } }),
      prisma.kcKitchen.count({ where: { businessId, isActive: true } }),
      prisma.coMeal.count({ where: { businessId } }),
      prisma.coMeal.count({ where: { businessId, isActive: true } }),
      prisma.coSubscriptionPlan.count({ where: { businessId, isActive: true } }),
      prisma.csUser.count({ where: { businessId } }),
      prisma.coOrder.count({ where: { businessId } }),
      prisma.kcKitchen.findMany({
        where: { businessId },
        select: {
          id: true, name: true, code: true, city: true, addressLine: true, phone: true,
          commissionPct: true, deliveryRadiusKm: true, supportsB2C: true, supportsB2B: true,
          latitude: true, longitude: true, isActive: true,
          _count: { select: { meals: true, customers: true, staffAccess: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.coOrder.groupBy({
        by: ['kitchenId'],
        where: { businessId, placedAt: { gte: startOfToday }, status: { not: 'CANCELLED' } },
        _count: { _all: true },
        _sum: { totalAmount: true },
      }),
      prisma.coOrder.groupBy({
        by: ['kitchenId'],
        where: { businessId, status: { not: 'CANCELLED' } },
        _count: { _all: true },
        _sum: { totalAmount: true, ownerCommissionAmount: true, branchNetAmount: true },
      }),
      prisma.branchLedger.groupBy({
        by: ['kitchenId', 'status'],
        where: { businessId },
        _sum: { netAmount: true, commissionAmount: true },
      }),
    ]);

  const todayMap = new Map(todayOrdersByK.map((r) => [r.kitchenId, r]));
  const totalMap = new Map(totalOrdersByK.map((r) => [r.kitchenId, r]));
  const ledgerMap = new Map();
  for (const row of ledgerByK) {
    const entry = ledgerMap.get(row.kitchenId) ?? { pending: 0, paid: 0 };
    if (row.status === 'PAID') entry.paid += Number(row._sum?.netAmount ?? 0);
    else entry.pending += Number(row._sum?.netAmount ?? 0);
    ledgerMap.set(row.kitchenId, entry);
  }

  const kitchenStats = kitchens.map((k) => {
    const td = todayMap.get(k.id);
    const tt = totalMap.get(k.id);
    const lg = ledgerMap.get(k.id) ?? { pending: 0, paid: 0 };
    const totalSales = Number(tt?._sum?.totalAmount ?? 0);
    const commissionPct = Number(k.commissionPct ?? 15);
    const rawOwner = Number(tt?._sum?.ownerCommissionAmount ?? 0);
    const ownerEarned = rawOwner > 0 ? rawOwner : Number(((totalSales * commissionPct) / 100).toFixed(2));
    const rawBranch = Number(tt?._sum?.branchNetAmount ?? 0);
    const branchNet = rawBranch > 0 ? rawBranch : Number((totalSales - ownerEarned).toFixed(2));

    return {
      id: k.id,
      name: k.name,
      code: k.code,
      city: k.city,
      addressLine: k.addressLine,
      phone: k.phone,
      commissionPct,
      deliveryRadiusKm: Number(k.deliveryRadiusKm ?? 10),
      supportsB2C: k.supportsB2C,
      supportsB2B: k.supportsB2B,
      latitude: k.latitude,
      longitude: k.longitude,
      isActive: k.isActive,
      todayOrders: td?._count?._all ?? 0,
      todaySales: Number(td?._sum?.totalAmount ?? 0),
      totalOrders: tt?._count?._all ?? 0,
      totalSales,
      ownerEarned,
      branchNet,
      pendingPayout: lg.pending,
      paidPayout: lg.paid,
      productsCount: k._count.meals,
      customersCount: k._count.customers,
      staffCount: k._count.staffAccess,
    };
  });

  res.json({
    success: true,
    data: {
      totalKitchens,
      activeKitchens,
      totalMeals,
      activeMeals,
      activePlans,
      customers,
      orders,
      kitchenStats,
    },
  });
}));

router.get('/reports/overview', wrap(async (req, res) => {
  const { businessId } = req.auth;
  const [byStatus, revenue, kitchens, categories, ingredients, recipes, customers] = await Promise.all([
    prisma.coOrder.groupBy({ by: ['status'], where: { businessId }, _count: { _all: true } }),
    prisma.coOrder.aggregate({ where: { businessId, status: 'DELIVERED' }, _sum: { totalAmount: true } }),
    prisma.kcKitchen.findMany({ where: { businessId }, select: { id: true, name: true, isActive: true, _count: { select: { orders: true } } } }),
    prisma.coMealCategory.findMany({ where: { businessId }, select: { id: true, name: true, _count: { select: { meals: true } } } }),
    prisma.coIngredient.count({ where: { businessId } }),
    prisma.coRecipe.count({ where: { businessId } }),
    prisma.csUser.count({ where: { businessId } }),
  ]);
  const settings = await prisma.owBusinessSettings.findUnique({ where: { businessId } });
  res.json({
    success: true,
    data: {
      currency: settings?.currency ?? 'INR',
      ordersByStatus: byStatus.map((s) => ({ status: s.status, count: s._count._all })),
      revenueDelivered: revenue._sum.totalAmount ?? 0,
      kitchens: kitchens.map((k) => ({ id: k.id, name: k.name, isActive: k.isActive, orders: k._count.orders })),
      mealsByCategory: categories.map((c) => ({ id: c.id, name: c.name, meals: c._count.meals })),
      totals: { ingredients, recipes, customers },
    },
  });
}));

router.get('/customers', wrap(async (req, res) => {
  const { businessId } = req.auth;
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const kitchenId = typeof req.query.kitchenId === 'string' && req.query.kitchenId ? req.query.kitchenId : undefined;
  const rows = await prisma.csUser.findMany({
    where: {
      businessId,
      ...(kitchenId ? { kitchenId } : {}),
      ...(q ? { OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { phone: { contains: q, mode: 'insensitive' } }] } : {}),
    },
    select: {
      id: true, fullName: true, email: true, phone: true, goal: true, dailyCalories: true, isActive: true, createdAt: true,
      kitchen: { select: { id: true, name: true, code: true } },
      _count: { select: { orders: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json({
    success: true,
    data: rows.map(({ _count, kitchen, ...r }) => ({
      ...r,
      kitchenId: kitchen?.id ?? null,
      kitchenName: kitchen?.name ?? 'Unassigned',
      orderCount: _count.orders,
    })),
  });
}));

router.get('/orders', wrap(async (req, res) => {
  const { businessId } = req.auth;
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
  const kitchenId = typeof req.query.kitchenId === 'string' && req.query.kitchenId ? req.query.kitchenId : undefined;
  const rows = await prisma.coOrder.findMany({
    where: { businessId, ...(status ? { status } : {}), ...(kitchenId ? { kitchenId } : {}) },
    include: { customer: { select: { fullName: true } }, kitchen: { select: { name: true } } },
    orderBy: { placedAt: 'desc' },
    take: 200,
  });
  res.json({
    success: true,
    data: rows.map((o) => ({
      id: o.id, status: o.status, totalAmount: o.totalAmount, placedAt: o.placedAt,
      customerName: o.customer.fullName, kitchenName: o.kitchen.name,
    })),
  });
}));

export default router;