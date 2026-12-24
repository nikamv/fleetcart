import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import Razorpay from 'razorpay';
import { ROLES } from '@gymfuel/shared';
import { razorpayConfig } from '../../config/env.js';
import { prisma } from '../../database/prisma.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { wrap } from '../../utils/asyncHandler.js';
import { writeMobileLog } from '../../utils/mobileLogger.js';
import { calculateKitchenBill, formatEtaLabel, getDiscountedBasePrice, round2 } from '../../utils/billing.js';
import { toPublicCustomer } from './auth.service.js';

const router = Router();
const hasRazorpay = !!(razorpayConfig.keyId && razorpayConfig.keySecret);
const razorpay = hasRazorpay
  ? new Razorpay({ key_id: razorpayConfig.keyId, key_secret: razorpayConfig.keySecret })
  : null;

const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Hosted Razorpay Checkout page for mobile WebView (uses public Key ID + Order ID only)
router.get('/payments/checkout', (req, res) => {
  const { orderId = '', amount = '0', name = '', email = '', contact = '' } = req.query;
  res.removeHeader('Content-Security-Policy');
  const displayConfig = {
    hide: [{ method: 'emi' }, { method: 'wallet' }, { method: 'paylater' }, { method: 'paypal' }],
  };

  res.type('html').send(`<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>GYMFUEL Payment</title>
    <style>body{margin:0;background:#0a0a0a;color:#ededed;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;}</style>
    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  </head>
  <body>
    <div id="status">Opening Razorpay Checkout...</div>
    <script>
      function send(payload) {
        if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
      window.onerror = function (msg, url, line) {
        send({ type: "WEB_JS_ERROR", error: String(msg), line: line });
      };
      var rzp = new Razorpay({
        key: ${JSON.stringify(razorpayConfig.keyId ?? '')},
        amount: ${JSON.stringify(String(amount))},
        currency: "INR",
        name: "GYMFUEL",
        description: "Fitness Meal Order",
        order_id: ${JSON.stringify(String(orderId))},
        prefill: { name: ${JSON.stringify(escHtml(name))}, email: ${JSON.stringify(escHtml(email))}, contact: ${JSON.stringify(escHtml(contact))} },
        config: { display: ${JSON.stringify(displayConfig)} },
        theme: { color: "#10b981" },
        handler: function (resp) {
          document.getElementById("status").innerText = "Payment received! Placing order...";
          send({ type: "SUCCESS", data: resp });
        },
        modal: { ondismiss: function () { send({ type: "CANCELLED" }); } }
      });
      rzp.on("payment.failed", function (resp) {
        send({ type: "FAILED", error: (resp.error && resp.error.description) || "Payment failed", code: resp.error && resp.error.code, reason: resp.error && resp.error.reason, step: resp.error && resp.error.step });
      });
      rzp.open();
    </script>
  </body>
</html>`);
});

// Public mobile debug log endpoint so client/WebView/payment errors are saved to logs/mobile-app.log
router.post('/debug-log', (req, res) => {
  const { level = 'INFO', event = 'MOBILE_EVENT', screen = '', details = {} } = req.body ?? {};
  writeMobileLog('MOBILE', level, screen ? `${screen}:${event}` : event, details);
  res.json({ success: true });
});

router.use(authenticate, requireRole(ROLES.CUSTOMER));

router.get('/me', wrap(async (req, res) => {
  const user = await prisma.csUser.findUnique({ where: { id: req.auth.userId } });
  if (!user || !user.isActive) throw new ApiError(401, 'UNAUTHENTICATED', 'Account not found');
  res.json({ success: true, data: { user: toPublicCustomer(user) } });
}));

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).nullish(),
  goal: z.string().trim().max(80).nullish(),
  dailyCalories: z.coerce.number().int().min(500).max(10000).nullish(),
  address: z.string().trim().max(300).nullish(),
  locationUrl: z.string().trim().max(500).nullish(),
});

router.patch('/me', validate({ body: updateProfileSchema }), wrap(async (req, res) => {
  const user = await prisma.csUser.update({
    where: { id: req.auth.userId },
    data: req.body,
  });
  res.json({ success: true, data: { user: toPublicCustomer(user) } });
}));

// All active products across all active kitchens (customers don't need to know about kitchens)
router.get('/products', wrap(async (req, res) => {
  const products = await prisma.coMeal.findMany({
    where: {
      businessId: req.auth.businessId,
      isActive: true,
      OR: [{ kitchenId: null }, { kitchen: { isActive: true } }],
    },
    include: {
      customizationGroups: { include: { options: true } },
      kitchen: {
        select: {
          id: true,
          name: true,
          city: true,
          prepTimeMins: true,
          discountPercent: true,
          gstEnabled: true,
          gstPercent: true,
          gstMode: true,
          deliveryChargeEnabled: true,
          deliveryChargeAmount: true,
          freeDeliveryAbove: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({
    success: true,
    data: products.map((p) => {
      const pricing = getDiscountedBasePrice(p, p.kitchen);
      return {
        ...p,
        discountPercent: pricing.discountPercent,
        discountedPrice: pricing.discountedBasePrice,
        etaLabel: formatEtaLabel(p.kitchen?.prepTimeMins),
      };
    }),
  });
}));

// Customer orders with delivery ETA & billing breakdown
router.get('/orders', wrap(async (req, res) => {
  const rows = await prisma.coOrder.findMany({
    where: { businessId: req.auth.businessId, customerId: req.auth.userId },
    include: { payment: { select: { method: true, status: true, provider: true, transactionRef: true } } },
    orderBy: { placedAt: 'desc' },
    take: 100,
  });
  res.json({
    success: true,
    data: rows.map((o) => ({
      id: o.id,
      status: o.status,
      subtotalAmount: o.subtotalAmount,
      discountAmount: o.discountAmount,
      gstAmount: o.gstAmount,
      deliveryCharge: o.deliveryCharge,
      gstMode: o.gstMode,
      totalAmount: o.totalAmount,
      deliveryAddress: o.deliveryAddress,
      deliveryLocationUrl: o.deliveryLocationUrl,
      deliverySlot: o.deliverySlot,
      paymentMethod: o.payment?.method ?? o.paymentMethod ?? 'COD',
      paymentStatus: o.payment?.status ?? 'PENDING',
      paymentProvider: o.payment?.provider ?? 'COD',
      itemsSummary: o.itemsSummary ?? [],
      placedAt: o.placedAt,
    })),
  });
}));

const cartItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  optionIds: z.array(z.string().uuid()).default([]),
});

async function buildKitchenOrderBuckets(businessId, items) {
  const productIds = [...new Set(items.map((i) => i.productId))];
  const products = await prisma.coMeal.findMany({
    where: { id: { in: productIds }, businessId, isActive: true },
    include: {
      customizationGroups: { include: { options: true } },
      kitchen: true,
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  let fallbackKitchen = null;
  const getFallbackKitchen = async () => {
    if (fallbackKitchen) return fallbackKitchen;
    const k = await prisma.kcKitchen.findFirst({ where: { businessId, isActive: true } });
    if (!k) throw new ApiError(400, 'NO_KITCHEN', 'No active kitchen available to fulfill order');
    fallbackKitchen = k;
    return k;
  };

  const byKitchen = new Map();
  const stockDecrements = new Map();

  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product) throw new ApiError(400, 'INVALID_PRODUCT', 'One or more products in your cart are unavailable');
    const nextUsed = (stockDecrements.get(product.id) ?? 0) + item.quantity;
    if (product.isSoldOut || product.stockQty < nextUsed) {
      throw new ApiError(
        400,
        'SOLD_OUT',
        product.isSoldOut || product.stockQty <= 0
          ? `"${product.name}" is sold out`
          : `Only ${product.stockQty} left for "${product.name}"`,
      );
    }
    stockDecrements.set(product.id, nextUsed);

    const kitchen = product.kitchen ?? (await getFallbackKitchen());
    const optMap = new Map(product.customizationGroups.flatMap((g) => g.options.map((o) => [o.id, o])));
    let optionsPriceDelta = 0;
    let unitCalories = Number(product.calories);
    const optionNames = [];
    for (const oid of item.optionIds ?? []) {
      const opt = optMap.get(oid);
      if (!opt) throw new ApiError(400, 'INVALID_OPTION', 'Invalid customization option selected');
      optionsPriceDelta += Number(opt.priceDelta);
      unitCalories += Number(opt.calories);
      optionNames.push(opt.name);
    }

    const pricing = getDiscountedBasePrice(product, kitchen);
    const unitPrice = round2(pricing.discountedBasePrice + optionsPriceDelta);

    if (!byKitchen.has(kitchen.id)) {
      byKitchen.set(kitchen.id, { kitchen, lineItems: [], summary: [] });
    }
    const bucket = byKitchen.get(kitchen.id);
    bucket.lineItems.push({
      basePrice: product.basePrice,
      discountPercent: product.discountPercent,
      optionsPriceDelta,
      quantity: item.quantity,
    });
    bucket.summary.push({
      productId: product.id,
      name: product.name,
      quantity: item.quantity,
      unitPrice,
      calories: Math.round(unitCalories * item.quantity),
      options: optionNames,
    });
  }

  let subtotalAmount = 0;
  let discountAmount = 0;
  let gstAmount = 0;
  let deliveryCharge = 0;
  let totalAmount = 0;
  let gstMode = 'NONE';
  let gstPercent = 0;
  let etaLabel = '25-35 mins';

  for (const bucket of byKitchen.values()) {
    bucket.bill = calculateKitchenBill({ kitchen: bucket.kitchen, lineItems: bucket.lineItems });
    subtotalAmount = round2(subtotalAmount + bucket.bill.subtotalAmount);
    discountAmount = round2(discountAmount + bucket.bill.discountAmount);
    gstAmount = round2(gstAmount + bucket.bill.gstAmount);
    deliveryCharge = round2(deliveryCharge + bucket.bill.deliveryCharge);
    totalAmount = round2(totalAmount + bucket.bill.totalAmount);
    if (bucket.bill.gstMode !== 'NONE') {
      gstMode = bucket.bill.gstMode;
      gstPercent = bucket.bill.gstPercent;
    }
    etaLabel = bucket.bill.etaLabel;
  }

  return {
    byKitchen,
    stockDecrements,
    byId,
    quote: { subtotalAmount, discountAmount, gstAmount, gstPercent, gstMode, deliveryCharge, totalAmount, etaLabel },
  };
}

router.post('/checkout-quote', validate({ body: z.object({ items: z.array(cartItemSchema).min(1) }) }), wrap(async (req, res) => {
  const { quote } = await buildKitchenOrderBuckets(req.auth.businessId, req.body.items);
  res.json({ success: true, data: quote });
}));

const placeOrderSchema = z.object({
  deliveryAddress: z.string().trim().min(5, 'Enter your delivery address').max(300),
  deliveryLocationUrl: z.string().trim().max(500).nullish(),
  deliverySlot: z.string().trim().min(2).max(80).default('25-35 mins'),
  paymentMethod: z.string().trim().min(2).max(50).default('COD'),
  paymentProvider: z.string().trim().max(50).optional(),
  transactionRef: z.string().trim().max(120).nullish(),
  razorpayOrderId: z.string().trim().max(120).optional(),
  razorpayPaymentId: z.string().trim().max(120).optional(),
  razorpaySignature: z.string().trim().max(200).optional(),
  items: z.array(cartItemSchema).min(1, 'Cart is empty'),
});

// Creates a Razorpay Order when keys are configured (computes exact bill from DB when items provided)
router.post('/payments/create-intent', validate({
  body: z.object({
    amount: z.coerce.number().positive().optional(),
    items: z.array(cartItemSchema).optional(),
  }).refine((v) => v.amount || (v.items && v.items.length > 0), { message: 'Amount or items required' }),
}), wrap(async (req, res) => {
  let payableAmount = Number(req.body.amount ?? 0);
  if (req.body.items?.length) {
    const { quote } = await buildKitchenOrderBuckets(req.auth.businessId, req.body.items);
    payableAmount = quote.totalAmount;
  }
  if (razorpay) {
    const rzpOrder = await razorpay.orders.create({
      amount: Math.round(payableAmount * 100),
      currency: 'INR',
      receipt: `gf_${Date.now().toString(36)}`,
    });
    writeMobileLog('API', 'INFO', 'RAZORPAY_ORDER_CREATED', {
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      mode: razorpayConfig.mode,
    });
    return res.json({
      success: true,
      data: {
        gatewayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: razorpayConfig.keyId,
        razorpayMode: razorpayConfig.mode,
        mode: 'RAZORPAY',
      },
    });
  }
  return res.json({
    success: true,
    data: {
      gatewayOrderId: `order_test_${Date.now().toString(36)}`,
      amount: Math.round(payableAmount * 100),
      currency: 'INR',
      mode: 'TEST_GATEWAY',
    },
  });
}));

router.post('/orders', validate({ body: placeOrderSchema }), wrap(async (req, res) => {
  const { businessId, userId } = req.auth;
  const {
    deliveryAddress, deliveryLocationUrl, deliverySlot, paymentMethod, paymentProvider,
    transactionRef, razorpayOrderId, razorpayPaymentId, razorpaySignature, items,
  } = req.body;
  const isOnline = paymentMethod.toUpperCase().includes('ONLINE') || paymentMethod.toUpperCase().includes('UPI');
  const normMethod = isOnline ? 'ONLINE' : 'COD';

  if (isOnline && razorpay && (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature)) {
    throw new ApiError(400, 'PAYMENT_REQUIRED', 'Complete Razorpay payment before placing order');
  }
  if (isOnline && razorpay && razorpayOrderId && razorpayPaymentId && razorpaySignature) {
    const expected = crypto
      .createHmac('sha256', razorpayConfig.keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');
    if (expected !== razorpaySignature) {
      throw new ApiError(400, 'INVALID_PAYMENT_SIGNATURE', 'Payment verification failed');
    }
  }

  const normProvider = paymentProvider || (isOnline ? (razorpay ? 'RAZORPAY' : 'TEST_UPI') : 'COD');
  const txRef = razorpayPaymentId || transactionRef || (isOnline ? `TXN-${Date.now().toString(36).toUpperCase()}` : null);
  const customer = await prisma.csUser.findUnique({ where: { id: userId }, select: { locationUrl: true } });
  const resolvedLocationUrl = deliveryLocationUrl || customer?.locationUrl || null;

  const { byKitchen, stockDecrements } = await buildKitchenOrderBuckets(businessId, items);

  const created = await prisma.$transaction(async (tx) => {
    for (const [pid, qtyUsed] of stockDecrements.entries()) {
      const prod = await tx.coMeal.findUniqueOrThrow({ where: { id: pid } });
      if (prod.isSoldOut || prod.stockQty < qtyUsed) {
        throw new ApiError(
          400,
          'SOLD_OUT',
          prod.isSoldOut || prod.stockQty <= 0 ? `"${prod.name}" is sold out` : `Only ${prod.stockQty} left for "${prod.name}"`,
        );
      }
      const remaining = Math.max(0, prod.stockQty - qtyUsed);
      await tx.coMeal.update({
        where: { id: pid },
        data: { stockQty: remaining, isSoldOut: remaining <= 0 },
      });
    }

    const orders = [];
    for (const [kid, bucket] of byKitchen.entries()) {
      const ord = await tx.coOrder.create({
        data: {
          businessId,
          kitchenId: kid,
          customerId: userId,
          subtotalAmount: bucket.bill.subtotalAmount,
          discountAmount: bucket.bill.discountAmount,
          gstAmount: bucket.bill.gstAmount,
          deliveryCharge: bucket.bill.deliveryCharge,
          gstMode: bucket.bill.gstMode,
          totalAmount: bucket.bill.totalAmount,
          deliveryAddress,
          deliveryLocationUrl: resolvedLocationUrl,
          deliverySlot: deliverySlot || bucket.bill.etaLabel,
          paymentMethod: normMethod,
          itemsSummary: bucket.summary,
          status: 'PENDING',
        },
      });
      const payment = await tx.coPayment.create({
        data: {
          businessId,
          kitchenId: kid,
          orderId: ord.id,
          customerId: userId,
          method: normMethod,
          provider: normProvider,
          status: isOnline ? 'PAID' : 'PENDING',
          amount: bucket.bill.totalAmount,
          transactionRef: txRef,
          paidAt: isOnline ? new Date() : null,
        },
      });
      if (isOnline) {
        await tx.coNotification.create({
          data: {
            customerId: userId,
            orderId: ord.id,
            title: 'Order Placed & Paid',
            message: `Payment received (₹${bucket.bill.totalAmount}). Your order #${ord.id.slice(0, 8)} has been placed!`,
          },
        });
      }
      orders.push({ ...ord, payment });
    }
    return orders;
  });

  res.status(201).json({
    success: true,
    data: created.map((o) => ({
      id: o.id,
      status: o.status,
      totalAmount: o.totalAmount,
      deliveryAddress: o.deliveryAddress,
      deliveryLocationUrl: o.deliveryLocationUrl,
      deliverySlot: o.deliverySlot,
      paymentMethod: o.payment?.method ?? o.paymentMethod ?? 'COD',
      paymentStatus: o.payment?.status ?? 'PENDING',
      paymentProvider: o.payment?.provider ?? 'COD',
      itemsSummary: o.itemsSummary ?? [],
      placedAt: o.placedAt,
    })),
  });
}));

// Order stage notifications
router.get('/notifications', wrap(async (req, res) => {
  const rows = await prisma.coNotification.findMany({
    where: { customerId: req.auth.userId },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  res.json({ success: true, data: rows });
}));

router.patch('/notifications/read', wrap(async (req, res) => {
  await prisma.coNotification.updateMany({
    where: { customerId: req.auth.userId, isRead: false },
    data: { isRead: true },
  });
  res.json({ success: true });
}));

router.post('/push-token', validate({ body: z.object({ pushToken: z.string().min(10).max(255) }) }), wrap(async (req, res) => {
  await prisma.csUser.update({
    where: { id: req.auth.userId },
    data: { pushToken: req.body.pushToken },
  });
  res.json({ success: true });
}));

export default router;
