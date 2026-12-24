import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../lib/theme';

export default function ProductCustomizerModal({ product, onClose, onAddToCart }) {
  const [pickedOpts, setPickedOpts] = useState({});
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setPickedOpts({});
    setQty(1);
  }, [product]);

  const calc = useMemo(() => {
    if (!product) return { unitPrice: 0, unitCalories: 0, price: 0, calories: 0, protein: 0, carbs: 0, fat: 0, optionNames: [] };
    let unitPrice = Number(product.discountedPrice ?? product.basePrice ?? 0);
    let unitCalories = Number(product.calories || 0);
    let protein = Number(product.proteinG || 0);
    let carbs = Number(product.carbsG || 0);
    let fat = Number(product.fatG || 0);
    const optionNames = [];
    for (const g of product.customizationGroups ?? []) {
      for (const o of g.options ?? []) {
        if (pickedOpts[o.id]) {
          unitPrice += Number(o.priceDelta || 0);
          unitCalories += Number(o.calories || 0);
          protein += Number(o.proteinG || 0);
          carbs += Number(o.carbsG || 0);
          fat += Number(o.fatG || 0);
          optionNames.push(o.name);
        }
      }
    }
    return {
      unitPrice,
      unitCalories,
      price: unitPrice * qty,
      calories: unitCalories * qty,
      protein: protein * qty,
      carbs: carbs * qty,
      fat: fat * qty,
      optionNames,
    };
  }, [product, pickedOpts, qty]);

  const handleAdd = () => {
    if (!product) return;
    const optionIds = Object.keys(pickedOpts).filter((k) => pickedOpts[k]);
    onAddToCart({
      productId: product.id,
      name: product.name,
      quantity: qty,
      optionIds,
      optionNames: calc.optionNames,
      unitPrice: calc.unitPrice,
      unitCalories: calc.unitCalories,
    });
    onClose();
  };

  return (
    <Modal visible={!!product} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalBg}>
        <View style={styles.modalCard}>
          <ScrollView>
            <Text style={styles.modalTitle}>{product?.name}</Text>
            <Text style={styles.sub}>
              {product?.kitchen?.name ? `${product.kitchen.name} · ` : ''}Customize your meal — nutrition and price update live.
            </Text>

            {(product?.customizationGroups ?? []).map((g) => (
              <View key={g.id} style={styles.group}>
                <Text style={styles.groupTitle}>{g.name}</Text>
                {g.options.map((o) => {
                  const on = !!pickedOpts[o.id];
                  return (
                    <Pressable key={o.id} onPress={() => setPickedOpts((p) => ({ ...p, [o.id]: !p[o.id] }))} style={[styles.optRow, on && styles.optRowOn]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.optName}>{o.name}</Text>
                        <Text style={styles.optMeta}>+{Number(o.calories)} kcal · P {Number(o.proteinG)}g</Text>
                      </View>
                      <Text style={styles.optPrice}>+₹{Number(o.priceDelta).toFixed(0)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <View style={styles.qtyRow}>
              <Text style={styles.label}>Quantity</Text>
              <View style={styles.qtyControls}>
                <Pressable onPress={() => setQty((q) => Math.max(1, q - 1))} style={styles.qtyBtn}><Text style={styles.qtyBtnText}>-</Text></Pressable>
                <Text style={styles.qtyVal}>{qty}</Text>
                <Pressable onPress={() => setQty((q) => Math.min(Math.max(1, product?.stockQty ?? 20), q + 1))} style={styles.qtyBtn}><Text style={styles.qtyBtnText}>+</Text></Pressable>
              </View>
            </View>

            <View style={styles.calcBox}>
              <Text style={styles.calcTitle}>Estimated Nutrition & Price</Text>
              <Text style={styles.calcMain}>₹{calc.price.toFixed(0)} · {Math.round(calc.calories)} kcal</Text>
              <Text style={styles.calcSub}>Protein {Math.round(calc.protein)}g · Carbs {Math.round(calc.carbs)}g · Fat {Math.round(calc.fat)}g</Text>
            </View>
          </ScrollView>

          <View style={styles.modalActions}>
            <Pressable style={styles.cancelBtn} onPress={onClose}><Text style={styles.cancelText}>Close</Text></Pressable>
            <Pressable style={styles.orderBtn} onPress={handleAdd}>
              <Text style={styles.orderText}>Add to Cart · ₹{calc.price.toFixed(0)}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '88%' },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 12, marginTop: 4, marginBottom: 14 },
  group: { marginBottom: 14 },
  groupTitle: { color: COLORS.text, fontWeight: '700', fontSize: 14, marginBottom: 8 },
  optRow: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, marginBottom: 6, backgroundColor: COLORS.bg },
  optRowOn: { borderColor: COLORS.brand, backgroundColor: 'rgba(16,185,129,0.12)' },
  optName: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  optMeta: { color: COLORS.muted, fontSize: 12 },
  optPrice: { color: COLORS.brand, fontWeight: '700' },
  qtyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 10 },
  label: { color: COLORS.text, fontWeight: '600', fontSize: 14 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  qtyBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  qtyVal: { color: '#fff', fontSize: 16, fontWeight: '700' },
  calcBox: { backgroundColor: 'rgba(16,185,129,0.12)', borderColor: 'rgba(16,185,129,0.35)', borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 8 },
  calcTitle: { color: COLORS.brand, fontSize: 12, fontWeight: '700' },
  calcMain: { color: '#fff', fontSize: 18, fontWeight: '800', marginTop: 2 },
  calcSub: { color: COLORS.text, fontSize: 12, marginTop: 2 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  cancelText: { color: COLORS.text, fontWeight: '600' },
  orderBtn: { flex: 2, backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  orderText: { color: '#fff', fontWeight: '700' },
});
