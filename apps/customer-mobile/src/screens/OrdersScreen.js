import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { COLORS } from '../lib/theme';
import LiveTrackingMap from '../components/LiveTrackingMap';

const STEPS = [
  { key: 'PENDING', label: 'Placed', icon: 'receipt-outline' },
  { key: 'CONFIRMED', label: 'Confirmed', icon: 'checkmark-circle-outline' },
  { key: 'PREPARING', label: 'Preparing', icon: 'flame-outline' },
  { key: 'PICKED_UP', label: 'Picked Up', icon: 'bag-check-outline' },
  { key: 'OUT_FOR_DELIVERY', label: 'On Way', icon: 'bicycle-outline' },
  { key: 'DELIVERED', label: 'Delivered', icon: 'home-outline' },
];

const STATUS_HINT = {
  PENDING: 'Waiting for branch confirmation',
  CONFIRMED: 'Order confirmed by branch',
  PREPARING: 'Preparing your order',
  PICKED_UP: 'Picked up by delivery partner',
  OUT_FOR_DELIVERY: 'Delivery partner is on the way',
  DELIVERED: 'Delivered — enjoy!',
  CANCELLED: 'Order was cancelled',
};

export default function OrdersScreen() {
  const [orders, setOrders] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/customer/orders');
      setOrders(res.data.data);
    } catch {
      // keep existing
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 5000);
      return () => clearInterval(timer);
    }, [load]),
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.brand} />}
        contentContainerStyle={{ padding: 16, gap: 14 }}
        ListEmptyComponent={<Text style={styles.empty}>No orders yet. Add meals to your Cart to place an order.</Text>}
        renderItem={({ item }) => {
          const cancelled = item.status === 'CANCELLED';
          const stepIdx = STEPS.findIndex((s) => s.key === item.status);
          return (
            <View style={styles.card}>
              <View style={styles.row}>
                <View>
                  <Text style={styles.orderId}>Order #{item.id.slice(0, 8)}</Text>
                  {!!item.kitchen?.name && (
                    <Text style={styles.branchSub}>{item.kitchen.name}{item.kitchen.city ? ` · ${item.kitchen.city}` : ''}</Text>
                  )}
                </View>
                <Text style={styles.total}>₹{Number(item.totalAmount).toFixed(0)}</Text>
              </View>

              {/* Current Stage Banner */}
              <View style={[styles.statusBanner, cancelled && styles.statusBannerCancel]}>
                <Text style={[styles.statusBannerText, cancelled && { color: COLORS.danger }]}>
                  {STATUS_HINT[item.status] ?? item.status}
                </Text>
              </View>

              {/* Connected Step-by-Step Delivery Indicator */}
              {!cancelled && (
                <View style={styles.stepperWrap}>
                  {STEPS.map((st, idx) => {
                    const done = idx <= stepIdx;
                    const current = idx === stepIdx;
                    return (
                      <View key={st.key} style={styles.stepCol}>
                        <View style={styles.stepLineRow}>
                          {idx > 0 && <View style={[styles.line, done && styles.lineOn]} />}
                          <View style={[styles.circle, done && styles.circleOn, current && styles.circleCurrent]}>
                            <Ionicons name={st.icon} size={14} color={done ? '#fff' : COLORS.muted} />
                          </View>
                          {idx < STEPS.length - 1 && <View style={[styles.line, idx < stepIdx && styles.lineOn]} />}
                        </View>
                        <Text style={[styles.stepText, done && styles.stepTextOn]}>{st.label}</Text>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Live Route & Moving Bike Map when partner is assigned / picked up */}
              {!cancelled && item.status !== 'DELIVERED' && (item.partner || ['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(item.status)) && (
                <LiveTrackingMap order={item} />
              )}

              {/* Delivery Details & Live Partner Info */}
              <View style={styles.deliveryBox}>
                {item.partner && (
                  <View style={styles.partnerRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.partnerTitle}>Partner: {item.partner.fullName}</Text>
                      <Text style={styles.address}>
                        {item.partner.vehicleType || 'Bike'}{item.partner.vehicleNumber ? ` · ${item.partner.vehicleNumber}` : ''}
                      </Text>
                    </View>
                    {!!item.partner.phone && (
                      <Pressable style={styles.callBtn} onPress={() => Linking.openURL(`tel:${item.partner.phone}`).catch(() => {})}>
                        <Ionicons name="call" size={14} color="#fff" />
                        <Text style={styles.callBtnText}>Call</Text>
                      </Pressable>
                    )}
                  </View>
                )}
                {!!item.deliveryOtp && !cancelled && item.status !== 'DELIVERED' && (
                  <Text style={styles.otpText}>Delivery OTP: <Text style={styles.otpVal}>{item.deliveryOtp}</Text></Text>
                )}
                {(item.deliverySlot || item.etaLabel) && (
                  <Text style={styles.deliveryLabel}>
                    ⚡ {item.status === 'DELIVERED' ? 'Delivered in' : 'Estimated Delivery'}: <Text style={styles.deliveryVal}>{item.deliverySlot || item.etaLabel}</Text>
                  </Text>
                )}
                {item.deliveryAddress && <Text style={styles.address}>Address: {item.deliveryAddress}</Text>}
                {item.paymentMethod && (
                  <Text style={styles.address}>
                    Payment: <Text style={styles.deliveryVal}>{item.paymentMethod} ({item.paymentStatus ?? 'PENDING'})</Text>
                  </Text>
                )}
                {item.deliveryLocationUrl && (
                  <Pressable onPress={() => Linking.openURL(item.deliveryLocationUrl).catch(() => {})}>
                    <Text style={styles.mapLink}>View Saved Map Pin →</Text>
                  </Pressable>
                )}
              </View>

              {Array.isArray(item.itemsSummary) && item.itemsSummary.length > 0 && (
                <View style={styles.itemsBox}>
                  {item.itemsSummary.map((s, idx) => (
                    <Text key={idx} style={styles.itemLine}>
                      {s.quantity}x {s.name}{s.options?.length ? ` (${s.options.join(', ')})` : ''} · ₹{Number(s.unitPrice * s.quantity).toFixed(0)}
                    </Text>
                  ))}
                </View>
              )}

              <Text style={styles.date}>Placed: {new Date(item.placedAt).toLocaleString()}</Text>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  empty: { color: COLORS.muted, textAlign: 'center', marginTop: 40 },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderId: { color: '#fff', fontWeight: '700', fontSize: 15 },
  branchSub: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  total: { color: COLORS.brand, fontWeight: '800', fontSize: 17 },
  statusBanner: { backgroundColor: 'rgba(16,185,129,0.12)', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  statusBannerCancel: { backgroundColor: 'rgba(239,68,68,0.12)' },
  statusBannerText: { color: COLORS.brand, fontSize: 13, fontWeight: '700' },

  stepperWrap: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 },
  stepCol: { flex: 1, alignItems: 'center', gap: 5 },
  stepLineRow: { flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'center' },
  line: { flex: 1, height: 2, backgroundColor: COLORS.border },
  lineOn: { backgroundColor: COLORS.brand },
  circle: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center' },
  circleOn: { backgroundColor: COLORS.brandDark, borderColor: COLORS.brand },
  circleCurrent: { borderWidth: 2, borderColor: '#fff' },
  stepText: { color: COLORS.muted, fontSize: 10, textAlign: 'center' },
  stepTextOn: { color: COLORS.brand, fontWeight: '700' },

  deliveryBox: { backgroundColor: COLORS.bg, borderRadius: 10, padding: 10, gap: 6 },
  partnerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  partnerTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  callBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.brandDark, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  callBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  otpText: { color: COLORS.muted, fontSize: 12 },
  otpVal: { color: '#f59e0b', fontWeight: '800', letterSpacing: 1.5 },
  deliveryLabel: { color: COLORS.muted, fontSize: 12 },
  deliveryVal: { color: COLORS.brand, fontWeight: '700' },
  address: { color: COLORS.text, fontSize: 12 },
  mapLink: { color: '#38bdf8', fontSize: 12, fontWeight: '600', marginTop: 2 },
  itemsBox: { gap: 2 },
  itemLine: { color: COLORS.text, fontSize: 12 },
  date: { color: COLORS.muted, fontSize: 11 },
});
