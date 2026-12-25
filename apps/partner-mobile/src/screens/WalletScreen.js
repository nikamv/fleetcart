import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../lib/api';
import { COLORS } from '../lib/theme';

export default function WalletScreen() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/partner/wallet');
      setData(res.data.data);
    } catch {
      // keep existing
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={COLORS.brand} size="large" /></View>;
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.brand} />}
    >
      <View style={styles.grid}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Today&apos;s Earnings</Text>
          <Text style={styles.statVal}>₹{Number(data?.todayEarnings ?? 0).toFixed(0)}</Text>
          <Text style={styles.statSub}>{data?.todayTrips ?? 0} trips</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Unsettled Balance</Text>
          <Text style={[styles.statVal, { color: COLORS.amber }]}>₹{Number(data?.unsettledBalance ?? 0).toFixed(0)}</Text>
          <Text style={styles.statSub}>Settled: ₹{Number(data?.settledBalance ?? 0).toFixed(0)}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Recent Trips ({data?.totalTrips ?? 0} total)</Text>
      {(data?.trips ?? []).length === 0 ? (
        <Text style={styles.empty}>No completed deliveries yet.</Text>
      ) : (
        (data?.trips ?? []).map((t) => (
          <View key={t.id} style={styles.tripCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.tripBranch}>{t.order?.kitchen?.name || 'Branch'}</Text>
              <Text style={styles.tripAmt}>+₹{Number(t.payoutAmount).toFixed(0)}</Text>
            </View>
            <Text style={styles.tripAddr}>{t.order?.deliveryAddress || '-'}</Text>
            <View style={styles.rowBetween}>
              <Text style={styles.tripDate}>{new Date(t.createdAt).toLocaleString()}</Text>
              <Text style={[styles.tripStatus, { color: t.status === 'PAID' ? COLORS.success : COLORS.amber }]}>{t.status}</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 16, gap: 12 },
  grid: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border },
  statLabel: { color: COLORS.muted, fontSize: 12 },
  statVal: { color: COLORS.brand, fontSize: 22, fontWeight: '900', marginTop: 4 },
  statSub: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  sectionTitle: { color: '#fff', fontSize: 16, fontWeight: '800', marginTop: 6 },
  empty: { color: COLORS.muted, textAlign: 'center', marginTop: 24 },
  tripCard: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 12, gap: 4, borderWidth: 1, borderColor: COLORS.border },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tripBranch: { color: '#fff', fontWeight: '700', fontSize: 14 },
  tripAmt: { color: COLORS.brand, fontWeight: '800', fontSize: 15 },
  tripAddr: { color: COLORS.muted, fontSize: 12 },
  tripDate: { color: COLORS.muted, fontSize: 11 },
  tripStatus: { fontSize: 11, fontWeight: '800' },
});
