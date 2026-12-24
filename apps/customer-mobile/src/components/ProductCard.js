import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, DIET_LABELS } from '../lib/theme';

export default function ProductCard({ item, onCustomize, onQuickAdd }) {
  const [qty, setQty] = useState(1);
  const stock = Number(item.stockQty ?? 0);
  const soldOut = !!item.isSoldOut || stock <= 0;
  const basePrice = Number(item.basePrice ?? 0);
  const discountPct = Number(item.discountPercent ?? 0);
  const finalPrice = Number(item.discountedPrice ?? basePrice);
  const etaLabel = item.etaLabel ?? '25-35 mins';

  const inc = () => setQty((q) => Math.min(Math.max(1, stock), q + 1));
  const dec = () => setQty((q) => Math.max(1, q - 1));

  const quickAdd = () => {
    if (soldOut) return;
    onQuickAdd({
      productId: item.id,
      name: item.name,
      quantity: qty,
      optionIds: [],
      optionNames: [],
      unitPrice: finalPrice,
      unitCalories: Number(item.calories),
    });
    setQty(1);
  };

  return (
    <View style={[styles.card, soldOut && styles.cardSoldOut]}>
      <Pressable onPress={() => !soldOut && onCustomize(item)}>
        <View style={styles.top}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <View style={styles.titleRow}>
              <Text style={styles.name}>{item.name}</Text>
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
                </Text>
              </View>
            )}
            <Text style={styles.meta}>
              {DIET_LABELS[item.dietType]} · {Number(item.calories)} kcal · {Number(item.proteinG)}g Protein
              {!soldOut ? ` · ⚡ ${etaLabel}` : ''}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.price}>₹{finalPrice.toFixed(0)}</Text>
            {discountPct > 0 && (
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
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  name: { color: '#fff', fontSize: 15, fontWeight: '700' },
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
