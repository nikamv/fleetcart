import { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { resolveMediaUrl } from '../lib/api';
import { COLORS } from '../lib/theme';

export default function ProductCustomizerModal({ product, orderType = 'B2C', onClose, onAddToCart }) {
  const minQty = orderType === 'B2B' ? Number(product?.b2bMinQty ?? 10) : 1;
  const [pickedOpts, setPickedOpts] = useState({});
  const [qty, setQty] = useState(minQty);

  useEffect(() => {
    setPickedOpts({});
    setQty(orderType === 'B2B' ? Number(product?.b2bMinQty ?? 10) : 1);
  }, [product, orderType]);

  const calc = useMemo(() => {
    if (!product) return { unitPrice: 0, unitCalories: 0, price: 0, optionNames: [] };
    const baseUnit = orderType === 'B2B' && product.b2bPrice != null
      ? Number(product.b2bPrice)
      : Number(product.discountedPrice ?? product.basePrice ?? 0);
    let unitPrice = baseUnit;
    let unitCalories = Number(product.calories || 0);
    const optionNames = [];
    for (const g of product.customizationGroups ?? []) {
      for (const o of g.options ?? []) {
        if (pickedOpts[o.id]) {
          unitPrice += Number(o.priceDelta || 0);
          unitCalories += Number(o.calories || 0);
          optionNames.push(o.name);
        }
      }
    }
    return {
      unitPrice,
      unitCalories,
      price: unitPrice * qty,
      optionNames,
    };
  }, [product, pickedOpts, qty, orderType]);

  const thumb = Array.isArray(product?.images) && product.images.length > 0 ? resolveMediaUrl(product.images[0]) : null;
  const attrs = Array.isArray(product?.attributeValues) && product.attributeValues.length > 0
    ? product.attributeValues.map((a) => [a.attrLabel || a.attrKey, a.attrValue])
    : (product?.attributes && typeof product.attributes === 'object' ? Object.entries(product.attributes) : []);

  const handleAdd = () => {
    if (!product) return;
    const optionIds = Object.keys(pickedOpts).filter((k) => pickedOpts[k]);
    onAddToCart({
      productId: product.id,
      name: product.name,
      quantity: qty,
      optionIds,
      optionNames: calc.optionNames,
      unitPrice: Number(product.discountedPrice ?? product.basePrice ?? 0),
      b2bPrice: product.b2bPrice != null ? Number(product.b2bPrice) : null,
      b2bMinQty: Number(product.b2bMinQty ?? 10),
      unitCalories: calc.unitCalories,
    });
    onClose();
  };

  return (
    <Modal visible={!!product} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalBg}>
        <View style={styles.modalCard}>
          <ScrollView>
            {!!thumb && <Image source={{ uri: thumb }} style={styles.heroImg} />}
            <Text style={styles.modalTitle}>{product?.name}</Text>
            <Text style={styles.sub}>
              {product?.kitchen?.name ? `${product.kitchen.name}${product.kitchen.city ? ` · ${product.kitchen.city}` : ''}` : 'FleetCart Branch'}
              {product?.category?.name ? ` · ${product.category.name}` : ''}
              {product?.etaLabel ? ` · ⚡ ${product.etaLabel}` : ''}
            </Text>

            {!!product?.description && (
              <Text style={styles.desc}>{product.description}</Text>
            )}

            {attrs.length > 0 && (
              <View style={styles.attrBox}>
                {attrs.map(([k, v]) => (
                  <View key={k} style={styles.attrPill}>
                    <Text style={styles.attrKey}>{k}: </Text>
                    <Text style={styles.attrVal}>{String(v)}</Text>
                  </View>
                ))}
              </View>
            )}

            {(product?.customizationGroups ?? []).map((g) => (
              <View key={g.id} style={styles.group}>
                <Text style={styles.groupTitle}>{g.name}</Text>
                {g.options.map((o) => {
                  const on = !!pickedOpts[o.id];
                  return (
                    <Pressable key={o.id} onPress={() => setPickedOpts((p) => ({ ...p, [o.id]: !p[o.id] }))} style={[styles.optRow, on && styles.optRowOn]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.optName}>{o.name}</Text>
                      </View>
                      <Text style={styles.optPrice}>+₹{Number(o.priceDelta).toFixed(0)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <View style={styles.qtyRow}>
              <Text style={styles.label}>Quantity {orderType === 'B2B' ? `(Min ${minQty})` : ''}</Text>
              <View style={styles.qtyControls}>
                <Pressable onPress={() => setQty((q) => Math.max(minQty, q - 1))} style={styles.qtyBtn}><Text style={styles.qtyBtnText}>-</Text></Pressable>
                <Text style={styles.qtyVal}>{qty}</Text>
                <Pressable onPress={() => setQty((q) => Math.min(Math.max(minQty, product?.stockQty ?? 20), q + 1))} style={styles.qtyBtn}><Text style={styles.qtyBtnText}>+</Text></Pressable>
              </View>
            </View>

            <View style={styles.calcBox}>
              <Text style={styles.calcTitle}>Total Price</Text>
              <Text style={styles.calcMain}>₹{calc.price.toFixed(0)}</Text>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.cancelBtn} onPress={onClose}><Text style={styles.cancelText}>Close</Text></Pressable>
            <Pressable style={styles.addBtn} onPress={handleAdd}>
              <Text style={styles.addText}>Add to Cart · ₹{calc.price.toFixed(0)}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '88%', borderTopWidth: 1, borderColor: COLORS.border },
  heroImg: { width: '100%', height: 170, borderRadius: 14, marginBottom: 12, backgroundColor: COLORS.bg },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 12, marginTop: 4, marginBottom: 10 },
  desc: { color: COLORS.text, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  attrBox: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  attrPill: { flexDirection: 'row', backgroundColor: COLORS.bg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: COLORS.border },
  attrKey: { color: COLORS.muted, fontSize: 12 },
  attrVal: { color: '#fff', fontSize: 12, fontWeight: '700' },
  group: { marginBottom: 14 },
  groupTitle: { color: COLORS.text, fontWeight: '700', fontSize: 14, marginBottom: 8 },
  optRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, marginBottom: 6 },
  optRowOn: { borderColor: COLORS.brand, backgroundColor: 'rgba(249,115,22,0.12)' },
  optName: { color: '#fff', fontWeight: '600', fontSize: 14 },
  optPrice: { color: COLORS.brand, fontWeight: '700', fontSize: 14 },
  qtyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 12 },
  label: { color: COLORS.text, fontWeight: '600', fontSize: 15 },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  qtyBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center' },
  qtyBtnText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  qtyVal: { color: '#fff', fontSize: 16, fontWeight: '700', minWidth: 22, textAlign: 'center' },
  calcBox: { backgroundColor: 'rgba(249,115,22,0.1)', borderWidth: 1, borderColor: 'rgba(249,115,22,0.35)', borderRadius: 12, padding: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  calcTitle: { color: COLORS.brand, fontSize: 13, fontWeight: '700' },
  calcMain: { color: '#fff', fontSize: 18, fontWeight: '800' },
  footer: { flexDirection: 'row', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  cancelBtn: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  cancelText: { color: COLORS.muted, fontWeight: '600' },
  addBtn: { flex: 2, backgroundColor: COLORS.brandDark, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  addText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
