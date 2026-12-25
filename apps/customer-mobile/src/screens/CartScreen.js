import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { COLORS } from '../lib/theme';

function parseCoordsFromUrl(url) {
  if (!url) return {};
  const m = /(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/.exec(url);
  if (!m) return {};
  return { deliveryLat: Number(m[1]), deliveryLng: Number(m[2]) };
}

export default function CartScreen({ navigation }) {
  const { user } = useAuth();
  const { items, orderType, updateQty, removeItem, totalPrice } = useCart();
  const [address, setAddress] = useState(user?.address ?? '');
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [error, setError] = useState('');
  const coords = parseCoordsFromUrl(user?.locationUrl);

  useEffect(() => {
    if (!address && user?.address) setAddress(user.address);
  }, [user?.address, address]);

  useEffect(() => {
    if (!items.length) {
      setQuote(null);
      return;
    }
    let active = true;
    setQuoting(true);
    api
      .post('/customer/checkout-quote', {
        orderType,
        ...coords,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, optionIds: i.optionIds })),
      })
      .then((res) => {
        if (active) setQuote(res.data.data);
      })
      .catch((e) => {
        if (active) setError(e.userMessage ?? '');
      })
      .finally(() => {
        if (active) setQuoting(false);
      });
    return () => { active = false; };
  }, [items, orderType, user?.locationUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  const payableTotal = quote ? Number(quote.totalAmount) : totalPrice;
  const etaLabel = quote?.etaLabel ?? '25-35 mins';

  const proceedToPayment = () => {
    setError('');
    if (address.trim().length < 5) return setError('Please enter your full delivery address');
    navigation.navigate('Payment', {
      deliveryAddress: address.trim(),
      deliverySlot: etaLabel,
      ...coords,
      quote,
    });
  };

  if (items.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyTitle}>Your cart is empty</Text>
        <Text style={styles.emptySub}>Browse the Menu and add customized fitness meals.</Text>
        <Pressable style={styles.browseBtn} onPress={() => navigation.navigate('Menu')}>
          <Text style={styles.btnText}>Browse Menu</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      {/* Zomato / Swiggy style Delivery ETA Banner */}
      <View style={styles.etaBanner}>
        <Ionicons name="flash" size={20} color={COLORS.brand} />
        <View style={{ flex: 1 }}>
          <Text style={styles.etaTitle}>Delivery in {etaLabel}</Text>
          <Text style={styles.etaSub}>Freshly prepared & delivered straight to your door</Text>
        </View>
      </View>

      <Text style={styles.section}>Cart Items</Text>
      {items.map((item) => {
        const unit = orderType === 'B2B' && item.b2bPrice != null ? Number(item.b2bPrice) : Number(item.unitPrice);
        return (
          <View key={item.key} style={styles.itemCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.name}</Text>
              {item.optionNames.length > 0 && <Text style={styles.itemOpts}>+ {item.optionNames.join(', ')}</Text>}
              <Text style={styles.itemMeta}>₹{(unit * item.quantity).toFixed(0)} · {item.quantity} × ₹{unit.toFixed(0)}</Text>
            </View>
            <View style={styles.qtyBox}>
              <Pressable onPress={() => updateQty(item.key, -1)} style={styles.qtyBtn}><Text style={styles.qtyBtnText}>-</Text></Pressable>
              <Text style={styles.qtyVal}>{item.quantity}</Text>
              <Pressable onPress={() => updateQty(item.key, 1)} style={styles.qtyBtn}><Text style={styles.qtyBtnText}>+</Text></Pressable>
            </View>
            <Pressable onPress={() => removeItem(item.key)} style={styles.delBtn}><Text style={styles.delText}>✕</Text></Pressable>
          </View>
        );
      })}

      <Text style={styles.section}>Delivery Address *</Text>
      <TextInput
        style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
        multiline
        value={address}
        onChangeText={setAddress}
        placeholder="Flat / House No, Street, Area, City"
        placeholderTextColor={COLORS.muted}
      />

      <View style={styles.summary}>
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Item Total</Text>
          <Text style={styles.sumVal}>₹{(quote?.subtotalAmount ?? totalPrice).toFixed(2)}</Text>
        </View>
        {Number(quote?.discountAmount ?? 0) > 0 && (
          <View style={styles.sumRow}>
            <Text style={[styles.sumLabel, { color: COLORS.brand }]}>Discount Applied</Text>
            <Text style={[styles.sumVal, { color: COLORS.brand }]}>-₹{Number(quote.discountAmount).toFixed(2)}</Text>
          </View>
        )}
        <View style={styles.sumRow}>
          <Text style={styles.sumLabel}>Delivery Fee</Text>
          <Text style={[styles.sumVal, Number(quote?.deliveryCharge ?? 0) === 0 && { color: COLORS.brand }]}>
            {Number(quote?.deliveryCharge ?? 0) > 0 ? `₹${Number(quote.deliveryCharge).toFixed(2)}` : 'FREE'}
          </Text>
        </View>
        {quote?.gstMode && quote.gstMode !== 'NONE' && (
          <View style={styles.sumRow}>
            <Text style={styles.sumLabel}>
              GST ({quote.gstPercent}% {quote.gstMode === 'INCLUDE' ? 'Included' : 'Extra'})
            </Text>
            <Text style={styles.sumVal}>
              {quote.gstMode === 'INCLUDE' ? `₹${Number(quote.gstAmount).toFixed(2)} (incl.)` : `+₹${Number(quote.gstAmount).toFixed(2)}`}
            </Text>
          </View>
        )}
        <View style={styles.divider} />
        <View style={styles.sumRow}>
          <Text style={styles.sumTotalLabel}>To Pay</Text>
          {quoting ? <ActivityIndicator color={COLORS.brand} size="small" /> : <Text style={styles.sumTotal}>₹{payableTotal.toFixed(0)}</Text>}
        </View>
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}

      <Pressable style={styles.checkoutBtn} onPress={proceedToPayment}>
        <Text style={styles.btnText}>Proceed to Payment · ₹{payableTotal.toFixed(0)} →</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 40 },
  emptyWrap: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  emptySub: { color: COLORS.muted, fontSize: 13, marginTop: 6, textAlign: 'center' },
  browseBtn: { backgroundColor: COLORS.brandDark, borderRadius: 10, paddingHorizontal: 20, paddingVertical: 12, marginTop: 18 },
  etaBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(16,185,129,0.12)',
    borderColor: COLORS.brand, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 6,
  },
  etaTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  etaSub: { color: COLORS.brand, fontSize: 12, marginTop: 2 },
  section: { color: COLORS.text, fontSize: 14, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  itemCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8, gap: 10 },
  itemName: { color: '#fff', fontWeight: '700', fontSize: 14 },
  itemOpts: { color: COLORS.brand, fontSize: 11, marginTop: 2 },
  itemMeta: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  qtyBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 28, height: 28, borderRadius: 6, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  qtyBtnText: { color: '#fff', fontWeight: '700' },
  qtyVal: { color: '#fff', fontWeight: '700' },
  delBtn: { padding: 4 },
  delText: { color: COLORS.danger, fontSize: 15, fontWeight: '700' },
  input: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 10, padding: 12, color: COLORS.text, fontSize: 14 },
  summary: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 18, gap: 8 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sumLabel: { color: COLORS.muted, fontSize: 13 },
  sumVal: { color: COLORS.text, fontWeight: '700', fontSize: 14 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 4 },
  sumTotalLabel: { color: '#fff', fontWeight: '800', fontSize: 15 },
  sumTotal: { color: COLORS.brand, fontWeight: '800', fontSize: 18 },
  error: { color: COLORS.danger, fontSize: 13, marginTop: 12 },
  checkoutBtn: { backgroundColor: COLORS.brandDark, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 16 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
