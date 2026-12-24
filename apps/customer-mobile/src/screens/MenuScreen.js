import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { COLORS } from '../lib/theme';
import ProductCard from '../components/ProductCard';
import ProductCustomizerModal from '../components/ProductCustomizerModal';

export default function MenuScreen({ navigation }) {
  const { user } = useAuth();
  const { addItem, itemCount, totalPrice } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/customer/products');
      setProducts(res.data.data ?? []);
    } catch (e) {
      setError(e.userMessage ?? 'Could not load meals');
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
    <View style={styles.container}>
      {user?.dailyCalories ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>Goal: {user.goal ?? 'Fitness'} · Daily target: {user.dailyCalories} kcal</Text>
        </View>
      ) : null}

      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.brand} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: itemCount ? 86 : 20 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={[styles.empty, error && { color: COLORS.danger }]}>{error || 'No meals available yet. Add products in Kitchen Web.'}</Text>
            {!!error && <Pressable onPress={load} style={styles.retryBtn}><Text style={styles.retryText}>Retry</Text></Pressable>}
          </View>
        }
        renderItem={({ item }) => (
          <ProductCard item={item} onCustomize={setSelected} onQuickAdd={addItem} />
        )}
      />

      {itemCount > 0 && (
        <Pressable style={styles.cartBar} onPress={() => navigation.navigate('Cart')}>
          <Text style={styles.cartBarText}>{itemCount} item{itemCount > 1 ? 's' : ''} · ₹{totalPrice.toFixed(0)}</Text>
          <Text style={styles.cartBarAction}>View Cart & Checkout →</Text>
        </Pressable>
      )}

      <ProductCustomizerModal product={selected} onClose={() => setSelected(null)} onAddToCart={addItem} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center' },
  banner: { backgroundColor: COLORS.surface, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: COLORS.border },
  bannerText: { color: COLORS.brand, fontWeight: '600', fontSize: 12 },
  emptyBox: { alignItems: 'center', marginTop: 40, gap: 10 },
  empty: { color: COLORS.muted, textAlign: 'center' },
  retryBtn: { backgroundColor: COLORS.brandDark, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8 },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  cartBar: {
    position: 'absolute', left: 16, right: 16, bottom: 14, backgroundColor: COLORS.brandDark,
    borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center', elevation: 6,
  },
  cartBarText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  cartBarAction: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
