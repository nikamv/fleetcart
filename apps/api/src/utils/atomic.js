import { ApiError } from './ApiError.js';

/**
 * Atomically deduct stock for each item inside a Prisma transaction.
 * Uses conditional updateMany (stockQty >= qty) so concurrent requests never oversell below 0.
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {Array<{ productId: string, quantity: number, name?: string }>} items
 */
export async function deductStockAtomic(tx, items) {
  // Sort by productId to avoid deadlocks when multiple transactions lock overlapping products
  const sorted = [...items].sort((a, b) => a.productId.localeCompare(b.productId));

  for (const item of sorted) {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new ApiError(400, 'INVALID_QUANTITY', 'Quantity must be a positive integer');
    }

    const updated = await tx.coMeal.updateMany({
      where: {
        id: item.productId,
        isActive: true,
        stockQty: { gte: qty },
      },
      data: {
        stockQty: { decrement: qty },
        orderCount: { increment: qty },
      },
    });

    if (updated.count === 0) {
      const label = item.name || item.productId;
      throw new ApiError(409, 'INSUFFICIENT_STOCK', `Insufficient stock for ${label}`);
    }

    // Mark sold out if stock reached 0
    await tx.coMeal.updateMany({
      where: { id: item.productId, stockQty: { lte: 0 } },
      data: { isSoldOut: true },
    });
  }
}

/**
 * Atomically claim an order for a delivery partner inside a Prisma transaction.
 * Uses conditional updateMany (partnerId IS NULL) so two partners can never claim the same order.
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {{ orderId: string, partnerId: string }} params
 */
export async function claimOrderAtomic(tx, { orderId, partnerId }) {
  const claimed = await tx.coOrder.updateMany({
    where: {
      id: orderId,
      partnerId: null,
      status: { in: ['CONFIRMED', 'PREPARING'] },
    },
    data: {
      partnerId,
      acceptedAt: new Date(),
    },
  });

  if (claimed.count === 0) {
    throw new ApiError(409, 'ORDER_ALREADY_CLAIMED', 'This order was already claimed by another partner or is no longer available');
  }

  await tx.orderDispatch.updateMany({
    where: { orderId, partnerId },
    data: { status: 'ACCEPTED' },
  });

  await tx.orderDispatch.updateMany({
    where: { orderId, partnerId: { not: partnerId }, status: 'PINGED' },
    data: { status: 'EXPIRED' },
  });

  await tx.deliveryPartner.update({
    where: { id: partnerId },
    data: { isBusy: true },
  });

  return tx.coOrder.findUnique({ where: { id: orderId } });
}
