import { prisma } from '../database/prisma.js';
import { sendExpoPush } from './push.js';

/**
 * Calculate Haversine distance between two coordinates in kilometers.
 * @param {number} lat1
 * @param {number} lon1
 * @param {number} lat2
 * @param {number} lon2
 * @returns {number}
 */
export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Asynchronously ping nearby online, approved, non-busy delivery partners for a confirmed order.
 * Safe to call fire-and-forget.
 * @param {string} orderId
 */
export async function dispatchNearbyPartners(orderId) {
  try {
    const order = await prisma.coOrder.findUnique({
      where: { id: orderId },
      include: {
        kitchen: {
          select: { id: true, name: true, city: true, latitude: true, longitude: true, deliveryRadiusKm: true },
        },
      },
    });
    if (!order || order.partnerId || !['CONFIRMED', 'PREPARING'].includes(order.status)) return;

    const partners = await prisma.deliveryPartner.findMany({
      where: {
        businessId: order.businessId,
        isApproved: true,
        isActive: true,
        isOnline: true,
        isBusy: false,
      },
    });

    if (!partners.length) return;

    const maxRadius = Number(order.kitchen?.deliveryRadiusKm ?? 10);
    const hasBranchCoords = order.kitchen?.latitude != null && order.kitchen?.longitude != null;
    const expiresAt = new Date(Date.now() + 2 * 60 * 1000);

    const eligible = [];
    for (const p of partners) {
      let dist = null;
      if (hasBranchCoords && p.currentLat != null && p.currentLng != null) {
        dist = Number(haversineKm(order.kitchen.latitude, order.kitchen.longitude, p.currentLat, p.currentLng).toFixed(2));
        if (dist > maxRadius) continue;
      }
      eligible.push({ partner: p, distanceKm: dist });
    }

    for (const { partner, distanceKm } of eligible) {
      await prisma.orderDispatch.upsert({
        where: { orderId_partnerId: { orderId: order.id, partnerId: partner.id } },
        update: { status: 'PINGED', distanceKm, expiresAt },
        create: { orderId: order.id, partnerId: partner.id, status: 'PINGED', distanceKm, expiresAt },
      });

      if (partner.pushToken) {
        sendExpoPush(partner.pushToken, {
          title: 'New Delivery Offer!',
          body: `Pickup from ${order.kitchen?.name ?? 'Branch'}${distanceKm != null ? ` (${distanceKm} km away)` : ''}`,
          data: { orderId: order.id, type: 'ORDER_DISPATCH' },
        });
      }
    }
  } catch (err) {
    console.error('[dispatchNearbyPartners]', err?.message || err);
  }
}
