import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { COLORS } from '../lib/theme';

const STEPS = [
  { key: 'PENDING', label: 'Placed', icon: 'receipt-outline' },
  { key: 'CONFIRMED', label: 'Confirmed', icon: 'checkmark-circle-outline' },
  { key: 'PREPARING', label: 'Preparing', icon: 'flame-outline' },
  { key: 'OUT_FOR_DELIVERY', label: 'On Way', icon: 'bicycle-outline' },
  { key: 'DELIVERED', label: 'Delivered', icon: 'home-outline' },
];

const STATUS_HINT = {
  PENDING: 'Waiting for kitchen confirmation',
  CONFIRMED: 'Order confirmed by kitchen',
  PREPARING: 'Chef is preparing your fresh meal',
  OUT_FOR_DELIVERY: 'Delivery partner is on the way',
  DELIVERED: 'Delivered — enjoy your meal!',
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
      const timer = setInterval(load, 8000);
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
                <Text style={styles.orderId}>Order #{item.id.slice(0, 8)}</Text>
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

              {/* Delivery Details */}
              <View style={styles.deliveryBox}>
                {item.deliverySlot && (
                  <Text style={styles.deliveryLabel}>
                    ⚡ {item.status === 'DELIVERED' ? 'Delivered in' : 'Estimated Delivery'}: <Text style={styles.deliveryVal}>{item.deliverySlot}</Text>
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
                      {s.quantity}x {s.name}{s.options?.length ? ` (${s.options.join(', ')})` : ''} · {s.calories} kcal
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

  deliveryBox: { backgroundColor: COLORS.bg, borderRadius: 10, padding: 10, gap: 4 },
  deliveryLabel: { color: COLORS.muted, fontSize: 12 },
  deliveryVal: { color: COLORS.brand, fontWeight: '700' },
  address: { color: COLORS.text, fontSize: 12 },
  mapLink: { color: '#38bdf8', fontSize: 12, fontWeight: '600', marginTop: 2 },
  itemsBox: { gap: 2 },
  itemLine: { color: COLORS.text, fontSize: 12 },
  date: { color: COLORS.muted, fontSize: 11 },
});
