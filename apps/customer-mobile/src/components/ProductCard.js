import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveMediaUrl } from '../lib/api';
import { COLORS } from '../lib/theme';

export default function ProductCard({ item, orderType = 'B2C', onCustomize, onQuickAdd }) {
  const minQty = orderType === 'B2B' ? Number(item.b2bMinQty ?? 10) : 1;
  const [qty, setQty] = useState(minQty);

  useEffect(() => {
    setQty(minQty);
  }, [minQty]);

  const stock = Number(item.stockQty ?? 0);
  const soldOut = !!item.isSoldOut || stock <= 0;
  const basePrice = Number(item.basePrice ?? 0);
  const discountPct = Number(item.discountPercent ?? 0);
  const b2bPrice = item.b2bPrice != null ? Number(item.b2bPrice) : null;
  const finalPrice = orderType === 'B2B' && b2bPrice != null ? b2bPrice : Number(item.discountedPrice ?? basePrice);
  const etaLabel = item.etaLabel ?? '25-35 mins';
  const thumb = Array.isArray(item.images) && item.images.length > 0 ? resolveMediaUrl(item.images[0]) : null;
  const attrs = Array.isArray(item.attributeValues) && item.attributeValues.length > 0
    ? item.attributeValues.slice(0, 3).map((a) => `${a.attrLabel || a.attrKey}: ${a.attrValue}`)
    : (item.attributes && typeof item.attributes === 'object'
      ? Object.entries(item.attributes).slice(0, 3).map(([k, v]) => `${k}: ${String(v)}`)
      : []);

  const inc = () => setQty((q) => Math.min(Math.max(minQty, stock), q + 1));
  const dec = () => setQty((q) => Math.max(minQty, q - 1));

  const quickAdd = () => {
    if (soldOut) return;
    onQuickAdd({
      productId: item.id,
      name: item.name,
      quantity: qty,
      optionIds: [],
      optionNames: [],
      unitPrice: Number(item.discountedPrice ?? basePrice),
      b2bPrice,
      b2bMinQty: Number(item.b2bMinQty ?? 10),
      unitCalories: Number(item.calories),
    });
    setQty(minQty);
  };

  return (
    <View style={[styles.card, soldOut && styles.cardSoldOut]}>
      <Pressable onPress={() => !soldOut && onCustomize(item)}>
        <View style={styles.top}>
          {!!thumb && <Image source={{ uri: thumb }} style={styles.thumb} />}
          <View style={{ flex: 1, paddingRight: 8 }}>
            <View style={styles.titleRow}>
              <Text style={styles.name}>{item.name}</Text>
              {!!item.category?.name && (
                <View style={styles.catBadge}>
                  <Text style={styles.catText}>{item.category.name}</Text>
                </View>
              )}
              {!!item.productType && item.productType !== 'GENERAL' && (
                <View style={styles.typeBadge}>
                  <Text style={styles.typeText}>{item.productType.replaceAll('_', ' ')}</Text>
                </View>
              )}
              {!!item.isTrending && (
                <View style={styles.trendBadge}>
                  <Text style={styles.trendText}>TRENDING</Text>
                </View>
              )}
              {soldOut && (
                <View style={styles.soldBadge}>
                  <Text style={styles.soldText}>SOLD OUT</Text>
                </View>
              )}
            </View>
            {!!item.kitchen?.name && (
              <View style={styles.branchRow}>
                <Ionicons name="storefront-outline" size={12} color={COLORS.muted} />
                <Text style={styles.branchText}>
                  {item.kitchen.name}{item.kitchen.city ? ` · ${item.kitchen.city}` : ''}
                  {!soldOut ? ` · ⚡ ${etaLabel}` : ''}
                </Text>
              </View>
            )}
            {attrs.length > 0 ? (
              <Text style={styles.meta} numberOfLines={1}>{attrs.join(' · ')}</Text>
            ) : Number(item.calories) > 0 ? (
              <Text style={styles.meta}>{Number(item.calories)} kcal · {Number(item.proteinG)}g Protein</Text>
            ) : item.description ? (
              <Text style={styles.meta} numberOfLines={1}>{item.description}</Text>
            ) : null}
            {orderType === 'B2B' && (
              <Text style={styles.b2bHint}>B2B Bulk · Min {minQty} units</Text>
            )}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.price}>₹{finalPrice.toFixed(0)}</Text>
            {orderType === 'B2C' && discountPct > 0 && (
              <Text style={styles.origPrice}>₹{basePrice.toFixed(0)} · {discountPct}% OFF</Text>
            )}
          </View>
        </View>
      </Pressable>

      <View style={styles.actions}>
        {soldOut ? (
          <Text style={styles.unavail}>Currently out of stock</Text>
        ) : (
          <>
            <View style={styles.qtyBox}>
              <Pressable onPress={dec} style={styles.qtyBtn} hitSlop={6}>
                <Text style={styles.qtyBtnText}>-</Text>
              </Pressable>
              <Text style={styles.qtyVal}>{qty}</Text>
              <Pressable onPress={inc} style={styles.qtyBtn} hitSlop={6}>
                <Text style={styles.qtyBtnText}>+</Text>
              </Pressable>
            </View>

            <View style={styles.rightBtns}>
              {item.customizationGroups?.length > 0 && (
                <Pressable style={styles.customBtn} onPress={() => onCustomize(item)}>
                  <Text style={styles.customBtnText}>Customize</Text>
                </Pressable>
              )}
              <Pressable style={styles.addBtn} onPress={quickAdd}>
                <Text style={styles.addBtnText}>Add ₹{(finalPrice * qty).toFixed(0)}</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14 },
  cardSoldOut: { opacity: 0.55 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: COLORS.bg },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  name: { color: '#fff', fontSize: 15, fontWeight: '700' },
  catBadge: { backgroundColor: 'rgba(249,115,22,0.16)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  catText: { color: COLORS.brand, fontSize: 10, fontWeight: '700' },
  typeBadge: { backgroundColor: 'rgba(56,189,248,0.16)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  typeText: { color: '#38bdf8', fontSize: 10, fontWeight: '700' },
  trendBadge: { backgroundColor: 'rgba(245,158,11,0.18)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  trendText: { color: '#f59e0b', fontSize: 10, fontWeight: '800' },
  b2bHint: { color: '#38bdf8', fontSize: 11, fontWeight: '600', marginTop: 3 },
  soldBadge: { backgroundColor: 'rgba(239,68,68,0.2)', borderColor: COLORS.danger, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  soldText: { color: COLORS.danger, fontSize: 10, fontWeight: '800' },
  branchRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  branchText: { color: COLORS.muted, fontSize: 11, fontWeight: '600' },
  meta: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  price: { color: COLORS.brand, fontSize: 16, fontWeight: '800' },
  origPrice: { color: COLORS.muted, fontSize: 11, textDecorationLine: 'line-through', marginTop: 2 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, gap: 8 },
  unavail: { color: COLORS.danger, fontSize: 12, fontWeight: '600' },
  qtyBox: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.bg, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 8, paddingVertical: 4 },
  qtyBtn: { width: 26, height: 26, justifyContent: 'center', alignItems: 'center' },
  qtyBtnText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  qtyVal: { color: '#fff', fontSize: 14, fontWeight: '700', minWidth: 16, textAlign: 'center' },
  rightBtns: { flexDirection: 'row', gap: 8 },
  customBtn: { borderColor: COLORS.brand, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  customBtnText: { color: COLORS.brand, fontSize: 13, fontWeight: '700' },
  addBtn: { backgroundColor: COLORS.brandDark, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
  addBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
