import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '@fleetcart/shared';
import { emailSchema } from '@fleetcart/validation';
import { prisma } from '../../database/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { wrap } from '../../utils/asyncHandler.js';
import { sendExpoPush } from '../../utils/push.js';
import { calculateKitchenBill } from '../../utils/billing.js';
import { parsePagination } from '../../utils/pagination.js';
import { dispatchNearbyPartners } from '../../utils/geo.js';

const router = Router();
router.use(authenticate, requireRole(ROLES.KITCHEN_MANAGER, ROLES.KITCHEN_STAFF));

/** Derive active kitchenId strictly from req.auth.kitchenIds (never trust arbitrary client IDs). */
function resolveKitchenId(req) {
  const allowed = req.auth.kitchenIds ?? [];
  if (!allowed.length) throw new ApiError(403, 'NO_KITCHEN_ASSIGNED', 'No kitchen assigned to this session');
  const requested = req.headers['x-branch-id'] || req.headers['x-kitchen-id'];
  if (typeof requested === 'string' && requested) {
    if (!allowed.includes(requested)) throw new ApiError(403, 'FORBIDDEN', 'You do not have access to this kitchen');
    return requested;
  }
  return allowed[0];
}

const idParams = z.object({ id: z.string().uuid('Invalid id') });
const num0 = z.coerce.number().min(0, 'Must be 0 or more').default(0);

const productSchema = z.object({
  name: z.string().trim().min(2, 'Product name must be at least 2 characters').max(120),
  description: z.string().trim().max(500).nullish(),
  categoryId: z.string().uuid().nullish(),
  productType: z.enum(['GENERAL', 'FOOD', 'CAFE', 'HOTEL', 'PIZZA', 'SNACKS', 'BEVERAGE', 'BAKERY', 'GROCERY', 'SUPPLEMENT', 'MEAL', 'DIET', 'B2B_BULK', 'COMBO', 'OTHER']).default('GENERAL'),
  dietType: z.enum(['VEG', 'NON_VEG', 'EGG', 'VEGAN']).default('VEG'),
  basePrice: z.coerce.number().min(0, 'Price must be 0 or more').default(0),
  b2bPrice: z.coerce.number().min(0).nullish(),
  b2bMinQty: z.coerce.number().int().min(1).default(10),
  isB2BOnly: z.boolean().default(false),
  isCombo: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  images: z.array(z.string().trim().max(1000)).default([]),
  attributes: z.record(z.any()).default({}),
  discountPercent: z.coerce.number().min(0).max(95).default(0),
  calories: num0,
  proteinG: num0,
  carbsG: num0,
  fatG: num0,
  stockQty: z.coerce.number().int().min(0, 'Stock cannot be negative').default(20),
  isSoldOut: z.boolean().default(false),
  isActive: z.boolean().default(true),
  comboItems: z.array(z.object({
    childProductId: z.string().uuid(),
    quantity: z.coerce.number().int().min(1).default(1),
  })).default([]),
  customizationGroups: z.array(z.object({
    name: z.string().trim().min(1, 'Group name is required').max(60),
    isRequired: z.boolean().default(false),
    maxSelect: z.coerce.number().int().min(1).default(1),
    options: z.array(z.object({
      name: z.string().trim().min(1, 'Option name is required').max(60),
      priceDelta: z.coerce.number().default(0),
      calories: num0,
      proteinG: num0,
      carbsG: num0,
      fatG: num0,
    })).default([]),
  })).default([]),
});

const customerSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: emailSchema,
  phone: z.string().trim().max(30).nullish(),
  goal: z.string().trim().max(80).nullish(),
  dailyCalories: z.coerce.number().int().min(500).max(10000).nullish(),
  notes: z.string().trim().max(500).nullish(),
  isActive: z.boolean().default(true),
});

const orderCreateSchema = z.object({
  customerId: z.string().uuid('Select a customer'),
  totalAmount: z.coerce.number().min(0, 'Total must be 0 or more').optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']).default('PENDING'),
  items: z.array(z.object({
    productId: z.string().uuid('Select a product'),
    quantity: z.coerce.number().int().min(1).max(100).default(1),
  })).optional(),
});

const orderStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'PREPARING', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']),
});

// Dashboard
router.get('/dashboard', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const kitchen = await prisma.kcKitchen.findFirst({ where: { id: kitchenId, businessId }, select: { id: true, name: true, code: true, city: true } });
  if (!kitchen) throw new ApiError(401, 'UNAUTHENTICATED', 'Kitchen session is no longer valid. Please log in again.');
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [productsCount, activeProducts, customersCount, ordersCount, todayOrdersCount, todaySalesAgg, totalSalesAgg, recentOrders, settings] = await Promise.all([
    prisma.coMeal.count({ where: { businessId, kitchenId } }),
    prisma.coMeal.count({ where: { businessId, kitchenId, isActive: true } }),
    prisma.csUser.count({ where: { businessId, OR: [{ kitchenId }, { orders: { some: { kitchenId } } }] } }),
    prisma.coOrder.count({ where: { businessId, kitchenId } }),
    prisma.coOrder.count({ where: { businessId, kitchenId, placedAt: { gte: startOfToday } } }),
    prisma.coOrder.aggregate({
      where: { businessId, kitchenId, placedAt: { gte: startOfToday }, status: { not: 'CANCELLED' } },
      _sum: { totalAmount: true },
    }),
    prisma.coOrder.aggregate({
      where: { businessId, kitchenId, status: { not: 'CANCELLED' } },
      _sum: { totalAmount: true },
    }),
    prisma.coOrder.findMany({
      where: { businessId, kitchenId },
      include: { customer: { select: { fullName: true } } },
      orderBy: { placedAt: 'desc' },
      take: 8,
    }),
    prisma.owBusinessSettings.findUnique({ where: { businessId } }),
  ]);
  res.json({
    success: true,
    data: {
      kitchen,
      currency: settings?.currency ?? 'INR',
      productsCount,
      activeProducts,
      customersCount,
      ordersCount,
      todayOrdersCount,
      todaySales: Number(todaySalesAgg._sum.totalAmount ?? 0),
      totalSales: Number(totalSalesAgg._sum.totalAmount ?? 0),
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        status: o.status,
        totalAmount: o.totalAmount,
        itemsSummary: o.itemsSummary ?? [],
        placedAt: o.placedAt,
        customerName: o.customer.fullName,
      })),
    },
  });
}));

// Products (customizable + nutrition calculation + dynamic fields + combos)
const productInclude = {
  category: { select: { id: true, name: true } },
  attributeValues: { orderBy: { createdAt: 'asc' } },
  customizationGroups: { include: { options: true } },
  comboItems: { include: { childProduct: { select: { id: true, name: true, basePrice: true, images: true } } } },
};

async function buildAttributeValueRows(kitchenId, attributes) {
  if (!attributes || typeof attributes !== 'object') return [];
  const entries = Object.entries(attributes).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  if (!entries.length) return [];
  const fields = await prisma.branchProductField.findMany({
    where: { kitchenId },
    select: { id: true, key: true, label: true },
  });
  const byKey = new Map(fields.map((f) => [f.key, f]));
  return entries.map(([k, v]) => {
    const matched = byKey.get(k);
    return {
      fieldId: matched?.id ?? null,
      attrKey: k,
      attrLabel: matched?.label ?? k,
      attrValue: String(v),
    };
  });
}

// Dynamic Categories for this branch
router.get('/categories', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const rows = await prisma.coMealCategory.findMany({
    where: { businessId, OR: [{ kitchenId }, { kitchenId: null }] },
    include: { _count: { select: { meals: true } } },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  res.json({ success: true, data: rows });
}));

router.post('/categories', validate({
  body: z.object({
    name: z.string().trim().min(1, 'Category name is required').max(80),
    sortOrder: z.coerce.number().int().default(0),
  }),
}), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const row = await prisma.coMealCategory.create({
    data: { businessId, kitchenId, name: req.body.name, sortOrder: req.body.sortOrder },
  });
  res.status(201).json({ success: true, data: row });
}));

router.patch('/categories/:id', validate({
  params: idParams,
  body: z.object({
    name: z.string().trim().min(1, 'Category name is required').max(80).optional(),
    sortOrder: z.coerce.number().int().optional(),
    isActive: z.boolean().optional(),
  }),
}), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.coMealCategory.findFirst({ where: { id: req.params.id, businessId, kitchenId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Category not found');
  const row = await prisma.coMealCategory.update({ where: { id: existing.id }, data: req.body });
  res.json({ success: true, data: row });
}));

router.delete('/categories/:id', validate({ params: idParams }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.coMealCategory.findFirst({ where: { id: req.params.id, businessId, kitchenId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Category not found');
  await prisma.coMealCategory.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { id: existing.id } });
}));

// Dynamic Product Form Schema & Custom Fields for this branch
const formFieldSchema = z.object({
  label: z.string().trim().min(1, 'Label is required').max(60),
  key: z.string().trim().min(1).max(60).optional(),
  fieldType: z.enum(['TEXT', 'NUMBER', 'SELECT', 'BOOLEAN', 'TEXTAREA']).default('TEXT'),
  options: z.array(z.string().trim().min(1)).default([]),
  placeholder: z.string().trim().max(120).nullish(),
  isRequired: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(0),
});

function toFieldKey(label, rawKey) {
  const base = (rawKey || label || 'field')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `field_${Date.now().toString(36)}`;
}

router.get('/form-schema', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const [kitchen, fields] = await Promise.all([
    prisma.kcKitchen.findFirst({
      where: { id: kitchenId, businessId },
      select: { businessCategory: true, showNutritionFields: true, showDietType: true, supportsB2C: true, supportsB2B: true },
    }),
    prisma.branchProductField.findMany({
      where: { kitchenId, businessId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    }),
  ]);
  res.json({
    success: true,
    data: {
      businessCategory: kitchen?.businessCategory ?? 'GENERAL',
      showNutritionFields: kitchen?.showNutritionFields ?? false,
      showDietType: kitchen?.showDietType ?? false,
      supportsB2C: kitchen?.supportsB2C ?? true,
      supportsB2B: kitchen?.supportsB2B ?? true,
      fields,
    },
  });
}));

router.patch('/form-schema', validate({
  body: z.object({
    businessCategory: z.string().trim().min(1).max(40).optional(),
    showNutritionFields: z.boolean().optional(),
    showDietType: z.boolean().optional(),
  }),
}), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const updated = await prisma.kcKitchen.updateMany({
    where: { id: kitchenId, businessId },
    data: req.body,
  });
  if (updated.count === 0) throw new ApiError(404, 'NOT_FOUND', 'Branch not found');
  res.json({ success: true, data: req.body });
}));

router.post('/form-fields', validate({ body: formFieldSchema }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const key = toFieldKey(req.body.label, req.body.key);
  const row = await prisma.branchProductField.create({
    data: {
      businessId,
      kitchenId,
      key,
      label: req.body.label,
      fieldType: req.body.fieldType,
      options: req.body.options,
      placeholder: req.body.placeholder ?? null,
      isRequired: req.body.isRequired,
      sortOrder: req.body.sortOrder,
    },
  });
  res.status(201).json({ success: true, data: row });
}));

router.patch('/form-fields/:id', validate({ params: idParams }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.branchProductField.findFirst({ where: { id: req.params.id, kitchenId, businessId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Field not found');
  const body = formFieldSchema.partial().parse(req.body);
  const row = await prisma.branchProductField.update({
    where: { id: existing.id },
    data: {
      ...body,
      ...(body.key ? { key: toFieldKey(body.label ?? existing.label, body.key) } : {}),
    },
  });
  res.json({ success: true, data: row });
}));

router.delete('/form-fields/:id', validate({ params: idParams }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.branchProductField.findFirst({ where: { id: req.params.id, kitchenId, businessId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Field not found');
  await prisma.branchProductField.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { id: existing.id } });
}));

router.get('/products', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const { skip, take, meta } = parsePagination(req.query, 50);
  const where = {
    businessId,
    kitchenId,
    ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.coMeal.findMany({ where, include: productInclude, orderBy: { createdAt: 'desc' }, skip, take }),
    prisma.coMeal.count({ where }),
  ]);
  res.json({ success: true, data: rows, pagination: meta(total) });
}));

router.post('/products', validate({ body: productSchema }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const { customizationGroups, comboItems, ...rest } = req.body;
  const isSoldOut = rest.stockQty <= 0 ? true : rest.isSoldOut;
  const isCombo = rest.productType === 'COMBO' ? true : rest.isCombo;
  const attrRows = await buildAttributeValueRows(kitchenId, rest.attributes);
  const row = await prisma.coMeal.create({
    data: {
      ...rest,
      isCombo,
      isSoldOut,
      businessId,
      kitchenId,
      variants: { create: [{ name: 'Standard', portionMultiplier: 1, price: rest.basePrice, isActive: rest.isActive }] },
      ...(attrRows.length ? { attributeValues: { create: attrRows } } : {}),
      ...(isCombo && comboItems.length
        ? { comboItems: { create: comboItems.map((c) => ({ childProductId: c.childProductId, quantity: c.quantity })) } }
        : {}),
      customizationGroups: {
        create: customizationGroups.map(({ options, ...g }) => ({ ...g, options: { create: options } })),
      },
    },
    include: productInclude,
  });
  res.status(201).json({ success: true, data: row });
}));

router.patch('/products/:id', validate({ params: idParams }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.coMeal.findFirst({ where: { id: req.params.id, businessId, kitchenId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Product not found');
  const { customizationGroups, comboItems, ...rest } = productSchema.partial().parse(req.body);
  const patchData = { ...rest };
  if (typeof rest.stockQty === 'number') {
    patchData.isSoldOut = rest.stockQty <= 0 ? true : Boolean(rest.isSoldOut ?? false);
  } else if (rest.isSoldOut === true) {
    patchData.stockQty = 0;
  }
  const attrRows = rest.attributes ? await buildAttributeValueRows(kitchenId, rest.attributes) : null;
  const row = await prisma.coMeal.update({
    where: { id: existing.id },
    data: {
      ...patchData,
      ...(attrRows ? { attributeValues: { deleteMany: {}, create: attrRows } } : {}),
      ...(comboItems
        ? {
            comboItems: {
              deleteMany: {},
              create: comboItems.map((c) => ({ childProductId: c.childProductId, quantity: c.quantity })),
            },
          }
        : {}),
      ...(customizationGroups
        ? {
            customizationGroups: {
              deleteMany: {},
              create: customizationGroups.map(({ options, ...g }) => ({ ...g, options: { create: options } })),
            },
          }
        : {}),
    },
    include: productInclude,
  });
  res.json({ success: true, data: row });
}));

router.delete('/products/:id', validate({ params: idParams }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.coMeal.findFirst({ where: { id: req.params.id, businessId, kitchenId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Product not found');
  await prisma.coMeal.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { id: existing.id } });
}));

// Customers who ordered from this kitchen branch (or were created by it)
router.get('/customers', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const { skip, take, meta } = parsePagination(req.query, 50);
  const where = {
    businessId,
    AND: [
      { OR: [{ kitchenId }, { orders: { some: { kitchenId } } }] },
      ...(q ? [{ OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { phone: { contains: q, mode: 'insensitive' } }] }] : []),
    ],
  };
  const [rows, total] = await Promise.all([
    prisma.csUser.findMany({
      where,
      select: {
        id: true, fullName: true, email: true, phone: true, goal: true, dailyCalories: true, notes: true,
        isActive: true, createdAt: true, orders: { where: { kitchenId }, select: { id: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.csUser.count({ where }),
  ]);
  res.json({ success: true, data: rows.map(({ orders, ...r }) => ({ ...r, orderCount: orders.length })), pagination: meta(total) });
}));

router.post('/customers', validate({ body: customerSchema }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const row = await prisma.csUser.create({
    data: { ...req.body, businessId, kitchenId },
    select: { id: true, fullName: true, email: true, phone: true, goal: true, dailyCalories: true, notes: true, isActive: true, createdAt: true },
  });
  res.status(201).json({ success: true, data: { ...row, orderCount: 0 } });
}));

router.patch('/customers/:id', validate({ params: idParams }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.csUser.findFirst({ where: { id: req.params.id, businessId, kitchenId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Customer not found');
  const body = customerSchema.partial().parse(req.body);
  const row = await prisma.csUser.update({
    where: { id: existing.id },
    data: body,
    select: { id: true, fullName: true, email: true, phone: true, goal: true, dailyCalories: true, notes: true, isActive: true, createdAt: true },
  });
  res.json({ success: true, data: row });
}));

router.delete('/customers/:id', validate({ params: idParams }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.csUser.findFirst({ where: { id: req.params.id, businessId, kitchenId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Customer not found');
  await prisma.csUser.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { id: existing.id } });
}));

// Orders for this kitchen
const STATUS_MESSAGES = {
  CONFIRMED: ['Order Confirmed', 'Your meal order has been confirmed by the kitchen.'],
  PREPARING: ['Preparing Your Meal', 'The kitchen has started preparing your fresh meal!'],
  OUT_FOR_DELIVERY: ['Out for Delivery', 'Your meal is on the way with our delivery partner.'],
  DELIVERED: ['Order Delivered', 'Your FleetCart meal has been delivered. Enjoy!'],
  CANCELLED: ['Order Cancelled', 'Your order was cancelled by the kitchen.'],
};

router.get('/orders', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
  const { skip, take, meta } = parsePagination(req.query, 50);
  const where = { businessId, kitchenId, ...(status ? { status } : {}) };
  const [rows, total] = await Promise.all([
    prisma.coOrder.findMany({
      where,
      include: {
        customer: { select: { id: true, fullName: true, phone: true, address: true, locationUrl: true } },
        payment: { select: { id: true, method: true, status: true, provider: true, transactionRef: true } },
        partner: { select: { id: true, fullName: true, phone: true, vehicleNumber: true } },
      },
      orderBy: { placedAt: 'desc' },
      skip,
      take,
    }),
    prisma.coOrder.count({ where }),
  ]);
  res.json({
    success: true,
    data: rows.map((o) => ({
      id: o.id,
      orderType: o.orderType,
      status: o.status,
      subtotalAmount: o.subtotalAmount,
      discountAmount: o.discountAmount,
      gstAmount: o.gstAmount,
      deliveryCharge: o.deliveryCharge,
      gstMode: o.gstMode,
      totalAmount: o.totalAmount,
      deliveryOtp: o.deliveryOtp,
      deliveryAddress: o.deliveryAddress ?? o.customer.address ?? null,
      deliveryLocationUrl: o.deliveryLocationUrl ?? o.customer.locationUrl ?? null,
      deliverySlot: o.deliverySlot,
      paymentMethod: o.payment?.method ?? o.paymentMethod ?? 'COD',
      paymentStatus: o.payment?.status ?? 'PENDING',
      paymentProvider: o.payment?.provider ?? 'COD',
      itemsSummary: o.itemsSummary ?? [],
      placedAt: o.placedAt,
      customerId: o.customer.id,
      customerName: o.customer.fullName,
      customerPhone: o.customer.phone,
      partner: o.partner ?? null,
    })),
    pagination: meta(total),
  });
}));

router.post('/orders', validate({ body: orderCreateSchema }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const { customerId, status, items } = req.body;
  const customer = await prisma.csUser.findFirst({
    where: { id: customerId, businessId, OR: [{ kitchenId }, { orders: { some: { kitchenId } } }] },
  });
  if (!customer) throw new ApiError(400, 'INVALID_CUSTOMER', 'Customer does not belong to this kitchen');

  let computedTotal = req.body.totalAmount ?? 0;
  let bill = { subtotalAmount: computedTotal, discountAmount: 0, gstAmount: 0, deliveryCharge: 0, gstMode: 'NONE', totalAmount: computedTotal };
  let itemsSummary = [];
  const stockDecrements = new Map();

  if (items?.length) {
    const kitchen = await prisma.kcKitchen.findUnique({ where: { id: kitchenId } });
    const productIds = [...new Set(items.map((i) => i.productId))];
    const products = await prisma.coMeal.findMany({ where: { id: { in: productIds }, businessId, kitchenId } });
    const byId = new Map(products.map((p) => [p.id, p]));
    const lineItems = [];
    for (const item of items) {
      const prod = byId.get(item.productId);
      if (!prod) throw new ApiError(400, 'INVALID_PRODUCT', 'Selected product does not belong to this kitchen');
      const used = (stockDecrements.get(prod.id) ?? 0) + item.quantity;
      if (prod.isSoldOut || prod.stockQty < used) {
        throw new ApiError(
          400,
          'SOLD_OUT',
          prod.isSoldOut || prod.stockQty <= 0 ? `"${prod.name}" is sold out` : `Only ${prod.stockQty} left for "${prod.name}"`,
        );
      }
      stockDecrements.set(prod.id, used);
      const unitPrice = Number(prod.basePrice);
      lineItems.push({ basePrice: unitPrice, discountPercent: prod.discountPercent, optionsPriceDelta: 0, quantity: item.quantity });
      itemsSummary.push({
        productId: prod.id,
        name: prod.name,
        quantity: item.quantity,
        unitPrice,
        calories: Math.round(Number(prod.calories) * item.quantity),
        options: [],
      });
    }
    bill = calculateKitchenBill({ kitchen, lineItems });
    if (req.body.totalAmount == null) computedTotal = bill.totalAmount;
  }

  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.coOrder.create({
      data: {
        businessId,
        kitchenId,
        customerId,
        status,
        subtotalAmount: bill.subtotalAmount,
        discountAmount: bill.discountAmount,
        gstAmount: bill.gstAmount,
        deliveryCharge: bill.deliveryCharge,
        gstMode: bill.gstMode,
        totalAmount: computedTotal,
        deliveryAddress: customer.address ?? null,
        deliveryLocationUrl: customer.locationUrl ?? null,
        deliverySlot: bill.etaLabel ?? '30-40 mins',
        paymentMethod: 'COD',
        itemsSummary,
      },
      include: { customer: { select: { fullName: true } } },
    });
    await tx.coPayment.create({
      data: {
        businessId,
        kitchenId,
        orderId: created.id,
        customerId,
        method: 'COD',
        provider: 'COD',
        status: 'PENDING',
        amount: computedTotal,
      },
    });
    for (const [pid, qtyUsed] of stockDecrements.entries()) {
      const prod = await tx.coMeal.findUniqueOrThrow({ where: { id: pid } });
      const remaining = Math.max(0, prod.stockQty - qtyUsed);
      await tx.coMeal.update({
        where: { id: pid },
        data: { stockQty: remaining, isSoldOut: remaining <= 0 },
      });
    }
    return created;
  });

  res.status(201).json({
    success: true,
    data: {
      id: row.id,
      status: row.status,
      totalAmount: row.totalAmount,
      itemsSummary: row.itemsSummary ?? [],
      placedAt: row.placedAt,
      customerName: row.customer.fullName,
    },
  });
}));

router.patch('/orders/:id', validate({ params: idParams, body: orderStatusSchema }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.coOrder.findFirst({ where: { id: req.params.id, businessId, kitchenId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Order not found');

  const isCancelling = existing.status !== 'CANCELLED' && req.body.status === 'CANCELLED';
  const isAccepting = ['CONFIRMED', 'PREPARING'].includes(req.body.status) && !existing.deliveryOtp;
  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.coOrder.update({
      where: { id: existing.id },
      data: {
        status: req.body.status,
        ...(isAccepting ? { deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)) } : {}),
        ...(req.body.status === 'CONFIRMED' && !existing.acceptedAt ? { acceptedAt: new Date() } : {}),
      },
    });
    if (isCancelling && Array.isArray(existing.itemsSummary)) {
      for (const item of existing.itemsSummary) {
        const qty = Number(item?.quantity || 0);
        if (qty <= 0) continue;
        const meal = item.productId
          ? await tx.coMeal.findFirst({ where: { id: item.productId, businessId } })
          : await tx.coMeal.findFirst({ where: { businessId, kitchenId, name: item.name } });
        if (meal) {
          const nextStock = Math.max(0, Number(meal.stockQty || 0)) + qty;
          await tx.coMeal.update({
            where: { id: meal.id },
            data: { stockQty: nextStock, isSoldOut: nextStock <= 0 },
          });
        }
      }
    }
    return updated;
  });

  // Notify customer when stage changes (DB + background Expo Push)
  const msg = STATUS_MESSAGES[req.body.status];
  if (msg && existing.status !== req.body.status) {
    const bodyText = `${msg[1]} (Order #${existing.id.slice(0, 8)})`;
    const [, customer] = await Promise.all([
      prisma.coNotification.create({
        data: { customerId: existing.customerId, orderId: existing.id, title: msg[0], message: bodyText },
      }),
      prisma.csUser.findUnique({ where: { id: existing.customerId }, select: { pushToken: true } }),
    ]);
    if (customer?.pushToken) {
      sendExpoPush(customer.pushToken, { title: msg[0], body: bodyText, data: { orderId: existing.id } });
    }
  }
  if (['CONFIRMED', 'PREPARING'].includes(req.body.status) && !row.partnerId) {
    dispatchNearbyPartners(row.id);
  }
  res.json({ success: true, data: row });
}));

// Branch Wallet & Ledger
router.get('/wallet', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const { skip, take, meta } = parsePagination(req.query, 50);

  const [entries, total, agg, pendingAgg, paidAgg] = await Promise.all([
    prisma.branchLedger.findMany({
      where: { businessId, kitchenId },
      include: {
        order: { select: { id: true, orderType: true, status: true, placedAt: true } },
        payoutBatch: { select: { id: true, utrReference: true, paidAt: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.branchLedger.count({ where: { businessId, kitchenId } }),
    prisma.branchLedger.aggregate({
      where: { businessId, kitchenId },
      _sum: { grossAmount: true, commissionAmount: true, netAmount: true },
    }),
    prisma.branchLedger.aggregate({
      where: { businessId, kitchenId, status: 'PENDING' },
      _sum: { netAmount: true },
    }),
    prisma.branchLedger.aggregate({
      where: { businessId, kitchenId, status: 'PAID' },
      _sum: { netAmount: true },
    }),
  ]);

  res.json({
    success: true,
    data: {
      summary: {
        totalGross: Number(agg._sum.grossAmount ?? 0),
        totalCommission: Number(agg._sum.commissionAmount ?? 0),
        totalNet: Number(agg._sum.netAmount ?? 0),
        pendingBalance: Number(pendingAgg._sum.netAmount ?? 0),
        settledBalance: Number(paidAgg._sum.netAmount ?? 0),
      },
      entries,
    },
    pagination: meta(total),
  });
}));

// Kitchen Payments Module
router.get('/payments', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const method = typeof req.query.method === 'string' && req.query.method ? req.query.method : undefined;
  const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;

  const [rows, allForSummary] = await Promise.all([
    prisma.coPayment.findMany({
      where: { businessId, kitchenId, ...(method ? { method } : {}), ...(status ? { status } : {}) },
      include: { order: { select: { id: true, status: true, customer: { select: { fullName: true, phone: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    prisma.coPayment.findMany({
      where: { businessId, kitchenId },
      select: { method: true, status: true, amount: true },
    }),
  ]);

  let onlineCollected = 0;
  let codCollected = 0;
  let codPending = 0;
  for (const p of allForSummary) {
    const amt = Number(p.amount);
    if (p.method === 'ONLINE' && p.status === 'PAID') onlineCollected += amt;
    else if (p.method === 'COD' && p.status === 'PAID') codCollected += amt;
    else if (p.method === 'COD' && p.status === 'PENDING') codPending += amt;
  }

  res.json({
    success: true,
    data: {
      summary: { onlineCollected, codCollected, codPending },
      payments: rows.map((p) => ({
        id: p.id,
        orderId: p.orderId,
        orderStatus: p.order.status,
        customerName: p.order.customer.fullName,
        customerPhone: p.order.customer.phone,
        method: p.method,
        provider: p.provider,
        status: p.status,
        amount: p.amount,
        transactionRef: p.transactionRef,
        paidAt: p.paidAt,
        createdAt: p.createdAt,
      })),
    },
  });
}));

router.patch('/payments/:id', validate({ params: idParams, body: z.object({ status: z.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED']) }) }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.coPayment.findFirst({ where: { id: req.params.id, businessId, kitchenId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Payment not found');
  const row = await prisma.coPayment.update({
    where: { id: existing.id },
    data: { status: req.body.status, paidAt: req.body.status === 'PAID' ? new Date() : null },
  });
  res.json({ success: true, data: row });
}));

// Branch Settings (address, ETA, discount, per-km delivery charge; GST is read-only from Super Admin)
const kitchenSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  addressLine: z.string().trim().max(300).nullish(),
  city: z.string().trim().max(100).nullish(),
  pincode: z.string().trim().max(20).nullish(),
  phone: z.string().trim().max(30).nullish(),
  prepTimeMins: z.coerce.number().int().min(10).max(180).optional(),
  discountPercent: z.coerce.number().min(0).max(95).optional(),
  deliveryChargeEnabled: z.boolean().optional(),
  deliveryBaseKm: z.coerce.number().min(0).max(50).optional(),
  deliveryChargeAmount: z.coerce.number().min(0).max(500).optional(),
  deliveryChargePerKm: z.coerce.number().min(0).max(200).optional(),
  freeDeliveryAbove: z.coerce.number().min(0).max(50000).nullish(),
});

router.get('/settings', wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const k = await prisma.kcKitchen.findFirst({ where: { id: kitchenId, businessId } });
  if (!k) throw new ApiError(404, 'NOT_FOUND', 'Kitchen not found');
  res.json({
    success: true,
    data: {
      id: k.id,
      name: k.name,
      code: k.code,
      addressLine: k.addressLine ?? '',
      city: k.city ?? '',
      pincode: k.pincode ?? '',
      phone: k.phone ?? '',
      prepTimeMins: k.prepTimeMins ?? 30,
      discountPercent: Number(k.discountPercent ?? 0),
      gstEnabled: Boolean(k.gstEnabled) && Number(k.gstPercent ?? 0) > 0,
      gstPercent: Number(k.gstPercent ?? 0),
      gstMode: k.gstMode === 'INCLUDE' ? 'INCLUDE' : 'EXCLUDE',
      deliveryChargeEnabled: Boolean(k.deliveryChargeEnabled),
      deliveryBaseKm: Number(k.deliveryBaseKm ?? 2),
      deliveryChargeAmount: Number(k.deliveryChargeAmount ?? 0),
      deliveryChargePerKm: Number(k.deliveryChargePerKm ?? 0),
      freeDeliveryAbove: k.freeDeliveryAbove != null ? Number(k.freeDeliveryAbove) : null,
    },
  });
}));

router.patch('/settings', validate({ body: kitchenSettingsSchema }), wrap(async (req, res) => {
  const kitchenId = resolveKitchenId(req);
  const { businessId } = req.auth;
  const existing = await prisma.kcKitchen.findFirst({ where: { id: kitchenId, businessId } });
  if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Kitchen not found');
  const updated = await prisma.kcKitchen.update({ where: { id: existing.id }, data: req.body });
  res.json({ success: true, data: updated });
}));

export default router;
