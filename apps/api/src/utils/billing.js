export const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

export function formatEtaLabel(prepTimeMins) {
  const mins = Math.max(10, Math.min(180, Number(prepTimeMins || 30)));
  return `${mins}-${mins + 10} mins`;
}

export function getEffectiveDiscountPercent(product, kitchen) {
  const prodPct = Number(product?.discountPercent || 0);
  const kitchenPct = Number(kitchen?.discountPercent || 0);
  const pct = prodPct > 0 ? prodPct : kitchenPct;
  return Math.min(95, Math.max(0, pct));
}

export function getDiscountedBasePrice(product, kitchen) {
  const basePrice = round2(Number(product?.basePrice || 0));
  const discountPercent = getEffectiveDiscountPercent(product, kitchen);
  const discountedBasePrice = round2(basePrice * (1 - discountPercent / 100));
  const discountPerUnit = round2(basePrice - discountedBasePrice);
  return { basePrice, discountPercent, discountedBasePrice, discountPerUnit };
}

export function calculateKitchenBill({ kitchen, lineItems, distanceKm = 0 }) {
  let subtotalAmount = 0;
  let discountAmount = 0;

  for (const line of lineItems) {
    const qty = Math.max(1, Number(line.quantity || 1));
    const { discountedBasePrice, discountPerUnit } = getDiscountedBasePrice(line, kitchen);
    const optionsDelta = round2(Number(line.optionsPriceDelta || 0));
    discountAmount += round2(discountPerUnit * qty);
    subtotalAmount += round2((discountedBasePrice + optionsDelta) * qty);
  }

  subtotalAmount = round2(subtotalAmount);
  discountAmount = round2(discountAmount);

  const gstPercent = Math.max(0, Number(kitchen?.gstPercent || 0));
  const gstEnabled = Boolean(kitchen?.gstEnabled) && gstPercent > 0;
  const gstMode = !gstEnabled ? 'NONE' : (kitchen?.gstMode === 'INCLUDE' ? 'INCLUDE' : 'EXCLUDE');
  const gstAmount = !gstEnabled
    ? 0
    : gstMode === 'INCLUDE'
      ? round2(subtotalAmount - subtotalAmount / (1 + gstPercent / 100))
      : round2(subtotalAmount * (gstPercent / 100));

  const deliveryEnabled = Boolean(kitchen?.deliveryChargeEnabled);
  const freeAbove = kitchen?.freeDeliveryAbove != null ? Number(kitchen.freeDeliveryAbove) : null;
  const baseKm = Math.max(0, Number(kitchen?.deliveryBaseKm ?? 0));
  const baseDelivery = Math.max(0, Number(kitchen?.deliveryChargeAmount || 0));
  const perKmRate = Math.max(0, Number(kitchen?.deliveryChargePerKm || 0));
  const distKm = Math.max(0, Number(distanceKm || 0));
  const extraKm = distKm > baseKm ? distKm - baseKm : 0;
  const deliveryCharge = !deliveryEnabled
    ? 0
    : freeAbove != null && freeAbove > 0 && subtotalAmount >= freeAbove
      ? 0
      : round2(baseDelivery + extraKm * perKmRate);

  const totalAmount = round2(subtotalAmount + (gstMode === 'EXCLUDE' ? gstAmount : 0) + deliveryCharge);

  return {
    subtotalAmount,
    discountAmount,
    gstAmount,
    gstPercent,
    gstMode,
    deliveryCharge,
    totalAmount,
    etaLabel: formatEtaLabel(kitchen?.prepTimeMins),
  };
}
