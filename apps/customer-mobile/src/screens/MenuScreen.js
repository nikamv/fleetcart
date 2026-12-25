import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { COLORS } from '../lib/theme';
import ProductCard from '../components/ProductCard';
import ProductCustomizerModal from '../components/ProductCustomizerModal';

const TYPE_TABS = ['ALL', 'FOOD', 'CAFE', 'HOTEL', 'PIZZA', 'SNACKS', 'BEVERAGE', 'BAKERY', 'GROCERY', 'COMBO', 'B2B_BULK'];

export default function MenuScreen({ navigation }) {
  const { user } = useAuth();
  const { addItem, orderType, setOrderType, itemCount, totalPrice } = useCart();
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [typeTab, setTypeTab] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = {
        type: typeTab === 'ALL' ? orderType : typeTab,
        ...(search.trim() ? { q: search.trim() } : {}),
      };
      const res = await api.get('/customer/products', { params });
      setProducts(res.data.data ?? []);
    } catch (e) {
      setError(e.userMessage ?? 'Could not load products');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orderType, typeTab, search]);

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

      <View style={styles.controls}>
        <View style={styles.modeRow}>
          {['B2C', 'B2B'].map((m) => (
            <Pressable key={m} onPress={() => setOrderType(m)} style={[styles.modeBtn, orderType === m && styles.modeBtnOn]}>
              <Text style={[styles.modeTxt, orderType === m && { color: '#fff' }]}>{m === 'B2C' ? 'Retail (B2C)' : 'Bulk (B2B)'}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={COLORS.muted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search product or branch..."
            placeholderTextColor={COLORS.muted}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {TYPE_TABS.map((t) => (
            <Pressable key={t} onPress={() => setTypeTab(t)} style={[styles.tabPill, typeTab === t && styles.tabPillOn]}>
              <Text style={[styles.tabTxt, typeTab === t && { color: '#fff' }]}>{t.replaceAll('_', ' ')}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.brand} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: itemCount ? 86 : 20 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={[styles.empty, error && { color: COLORS.danger }]}>{error || 'No products match your search.'}</Text>
            {!!error && <Pressable onPress={load} style={styles.retryBtn}><Text style={styles.retryText}>Retry</Text></Pressable>}
          </View>
        }
        renderItem={({ item }) => (
          <ProductCard item={item} orderType={orderType} onCustomize={setSelected} onQuickAdd={addItem} />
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
  controls: { paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  modeRow: { flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: 10, padding: 3, gap: 4 },
  modeBtn: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  modeBtnOn: { backgroundColor: COLORS.brandDark },
  modeTxt: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.surface, borderRadius: 10, paddingHorizontal: 10, height: 38 },
  searchInput: { flex: 1, color: '#fff', fontSize: 13 },
  tabPill: { backgroundColor: COLORS.surface, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  tabPillOn: { backgroundColor: COLORS.brandDark },
  tabTxt: { color: COLORS.muted, fontSize: 11, fontWeight: '700' },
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
