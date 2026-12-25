import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { useCart } from '../lib/cart';
import { COLORS } from '../lib/theme';
import ProductCard from '../components/ProductCard';
import ProductCustomizerModal from '../components/ProductCustomizerModal';

const FILTERS = ['All', 'Food', 'Cafe', 'Pizza', 'Snacks', 'Hotel', 'Grocery', 'Diet'];

export default function HomeScreen({ navigation }) {
  const { addItem, orderType, setOrderType, itemCount, totalPrice } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoadError('');
    try {
      const prodRes = await api.get('/customer/products', {
        params: { type: orderType, ...(search.trim() ? { q: search.trim() } : {}) },
      });
      setProducts(prodRes.data.data ?? []);
    } catch (e) {
      setLoadError(e.userMessage ?? 'Could not load products');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orderType, search]);

  useFocusEffect(useCallback(() => { loadProducts(); }, [loadProducts]));

  const offerCards = useMemo(() => {
    const list = products
      .filter((p) => Number(p.discountPercent ?? 0) > 0 && !p.isSoldOut && Number(p.stockQty ?? 0) > 0)
      .slice(0, 4)
      .map((p) => ({
        id: `deal-${p.id}`,
        tag: `${Number(p.discountPercent)}% OFF`,
        title: p.name,
        sub: `${p.kitchen?.name ?? 'Branch'} · ₹${Number(p.discountedPrice ?? p.basePrice).toFixed(0)}`,
        bg: '#2b1608',
        accent: COLORS.brand,
        onPress: () => setSelectedProduct(p),
      }));

    list.push(
      {
        id: 'promo-b2b',
        tag: 'BULK / B2B',
        title: 'Wholesale & Bulk Orders',
        sub: 'Switch to B2B mode for bulk pricing',
        bg: '#0f2233',
        accent: '#38bdf8',
        onPress: () => setOrderType('B2B'),
      },
      {
        id: 'promo-explore',
        tag: 'MARKETPLACE',
        title: 'Food, Cafe, Pizza & More',
        sub: 'Browse all branches & categories',
        bg: '#1c1917',
        accent: '#f59e0b',
        onPress: () => navigation.navigate('Menu'),
      },
    );
    return list;
  }, [products, setOrderType, navigation]);

  const trendingProducts = useMemo(() => {
    const t = products.filter((p) => p.isTrending && !p.isSoldOut && Number(p.stockQty ?? 0) > 0);
    return (t.length ? t : products.filter((p) => !p.isSoldOut && Number(p.stockQty ?? 0) > 0)).slice(0, 6);
  }, [products]);

  const comboProducts = useMemo(() => {
    return products.filter((p) => (p.isCombo || p.productType === 'COMBO') && !p.isSoldOut && Number(p.stockQty ?? 0) > 0).slice(0, 6);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !(p.kitchen?.name ?? '').toLowerCase().includes(q) && !(p.category?.name ?? '').toLowerCase().includes(q)) return false;
      if (filter !== 'All') {
        const want = filter.toUpperCase();
        if (p.productType !== want && !(p.category?.name ?? '').toUpperCase().includes(want)) return false;
      }
      return true;
    });
  }, [products, filter, search]);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{ paddingTop: 14, paddingBottom: itemCount ? 92 : 28 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadProducts(); }} tintColor={COLORS.brand} />}
      >
        {/* B2C / B2B Switcher */}
        <View style={styles.modeWrap}>
          {['B2C', 'B2B'].map((m) => {
            const active = orderType === m;
            return (
              <Pressable key={m} onPress={() => setOrderType(m)} style={[styles.modeBtn, active && styles.modeBtnActive]}>
                <Text style={[styles.modeText, active && styles.modeTextActive]}>
                  {m === 'B2C' ? 'Retail (B2C)' : 'Bulk / B2B'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Clean Search Bar */}
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={17} color={COLORS.muted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search products or branch names..."
            placeholderTextColor={COLORS.muted}
          />
          {!!search && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={COLORS.muted} />
            </Pressable>
          )}
        </View>

        {/* Offers Carousel */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.offerCarousel}>
          {offerCards.map((c) => (
            <Pressable key={c.id} onPress={c.onPress} style={[styles.offerCard, { backgroundColor: c.bg }]}>
              <Text style={[styles.offerTag, { color: c.accent }]}>{c.tag}</Text>
              <Text style={styles.offerTitle} numberOfLines={1}>{c.title}</Text>
              <Text style={styles.offerSub} numberOfLines={1}>{c.sub}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Trending Carousel */}
        {trendingProducts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.secHead}>
              <Text style={styles.secTitle}>Trending Now</Text>
              <Pressable onPress={() => navigation.navigate('Menu')}>
                <Text style={styles.seeAll}>Full Menu →</Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendCarousel}>
              {trendingProducts.map((item) => {
                const finalPrice = Number(item.discountedPrice ?? item.basePrice ?? 0);
                const disc = Number(item.discountPercent ?? 0);
                return (
                  <Pressable key={item.id} onPress={() => setSelectedProduct(item)} style={styles.trendCard}>
                    <View style={styles.trendTop}>
                      <Text style={styles.trendCat} numberOfLines={1}>{item.category?.name || item.productType}</Text>
                      {disc > 0 && <Text style={styles.trendDisc}>{disc}% OFF</Text>}
                    </View>
                    <Text style={styles.trendName} numberOfLines={1}>{item.name}</Text>
                    {!!item.kitchen?.name && (
                      <Text style={styles.trendBranch} numberOfLines={1}>{item.kitchen.name}</Text>
                    )}
                    <View style={styles.trendFoot}>
                      <Text style={styles.trendPrice}>₹{finalPrice.toFixed(0)}</Text>
                      <Pressable
                        style={styles.trendAdd}
                        onPress={() => addItem({
                          productId: item.id,
                          name: item.name,
                          quantity: 1,
                          optionIds: [],
                          optionNames: [],
                          unitPrice: finalPrice,
                          unitCalories: Number(item.calories),
                        })}
                      >
                        <Text style={styles.trendAddText}>ADD</Text>
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Combos Carousel */}
        {comboProducts.length > 0 && (
          <View style={styles.section}>
            <View style={styles.secHead}>
              <Text style={styles.secTitle}>Value Combos</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendCarousel}>
              {comboProducts.map((item) => {
                const finalPrice = orderType === 'B2B' && item.b2bPrice != null
                  ? Number(item.b2bPrice)
                  : Number(item.discountedPrice ?? item.basePrice ?? 0);
                return (
                  <Pressable key={item.id} onPress={() => setSelectedProduct(item)} style={styles.trendCard}>
                    <Text style={styles.trendName} numberOfLines={1}>{item.name}</Text>
                    {!!item.kitchen?.name && <Text style={styles.trendBranch} numberOfLines={1}>{item.kitchen.name}</Text>}
                    <View style={styles.trendFoot}>
                      <Text style={styles.trendPrice}>₹{finalPrice.toFixed(0)}</Text>
                      <Pressable style={styles.trendAdd} onPress={() => addItem({
                        productId: item.id,
                        name: item.name,
                        quantity: orderType === 'B2B' ? Number(item.b2bMinQty ?? 10) : 1,
                        optionIds: [],
                        optionNames: [],
                        unitPrice: Number(item.discountedPrice ?? item.basePrice ?? 0),
                        b2bPrice: item.b2bPrice != null ? Number(item.b2bPrice) : null,
                        b2bMinQty: Number(item.b2bMinQty ?? 10),
                        unitCalories: Number(item.calories),
                      })}>
                        <Text style={styles.trendAddText}>ADD</Text>
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Filter Chips + Product Feed */}
        <View style={styles.section}>
          <View style={styles.secHead}>
            <Text style={styles.secTitle}>Explore Products</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {FILTERS.map((f) => {
              const on = f === filter;
              return (
                <Pressable key={f} onPress={() => setFilter(f)} style={[styles.filterPill, on && styles.filterPillOn]}>
                  <Text style={[styles.filterText, on && styles.filterTextOn]}>{f}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {loading ? (
            <ActivityIndicator color={COLORS.brand} style={{ marginVertical: 28 }} />
          ) : loadError ? (
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: COLORS.danger }]}>{loadError}</Text>
              <Pressable onPress={loadProducts} style={styles.retryBtn}><Text style={styles.retryText}>Retry</Text></Pressable>
            </View>
          ) : filteredProducts.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No meals match your filter.</Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {filteredProducts.map((item) => (
                <ProductCard key={item.id} item={item} orderType={orderType} onCustomize={setSelectedProduct} onQuickAdd={addItem} />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {itemCount > 0 && (
        <Pressable style={styles.cartBar} onPress={() => navigation.navigate('Cart')}>
          <Text style={styles.cartBarText}>{itemCount} item{itemCount > 1 ? 's' : ''} · ₹{totalPrice.toFixed(0)}</Text>
          <Text style={styles.cartBarAction}>View Cart →</Text>
        </Pressable>
      )}

      <ProductCustomizerModal
        product={selectedProduct}
        orderType={orderType}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addItem}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10,
  },
  locWrap: { flex: 1, paddingRight: 10 },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  etaText: { color: COLORS.brand, fontSize: 12, fontWeight: '800' },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  addrText: { color: '#fff', fontSize: 15, fontWeight: '800', maxWidth: 185 },
  goalBadge: {
    backgroundColor: COLORS.surface, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6,
    alignItems: 'flex-end',
  },
  goalBadgeTitle: { color: COLORS.brand, fontSize: 11, fontWeight: '800' },
  goalBadgeSub: { color: COLORS.muted, fontSize: 11, marginTop: 1 },

  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 14,
    backgroundColor: COLORS.surface, borderRadius: 12, paddingHorizontal: 12, height: 44,
  },
  modeWrap: {
    flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, backgroundColor: COLORS.surface,
    borderRadius: 12, padding: 4, gap: 4,
  },
  modeBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  modeBtnActive: { backgroundColor: COLORS.brandDark },
  modeText: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  modeTextActive: { color: '#fff' },
  searchInput: { flex: 1, color: '#fff', fontSize: 14 },

  offerCarousel: { paddingHorizontal: 16, gap: 10, paddingBottom: 16 },
  offerCard: { width: 205, borderRadius: 14, padding: 14, justifyContent: 'center' },
  offerTag: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6, marginBottom: 4 },
  offerTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  offerSub: { color: COLORS.muted, fontSize: 11, marginTop: 3 },

  section: { paddingHorizontal: 16, marginTop: 4 },
  secHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  secTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  seeAll: { color: COLORS.brand, fontSize: 12, fontWeight: '700' },

  trendCarousel: { gap: 10, paddingBottom: 18 },
  trendCard: {
    width: 156, backgroundColor: COLORS.surface, borderRadius: 14, padding: 12,
  },
  trendTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  trendCat: { color: COLORS.brand, fontSize: 10, fontWeight: '700', flex: 1, paddingRight: 4 },
  trendDisc: { color: COLORS.success, fontSize: 10, fontWeight: '800' },
  trendName: { color: '#fff', fontSize: 14, fontWeight: '700' },
  trendMeta: { color: COLORS.muted, fontSize: 11, marginTop: 3 },
  trendBranch: { color: COLORS.muted, fontSize: 10, marginTop: 2 },
  trendFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 },
  trendPrice: { color: '#fff', fontSize: 14, fontWeight: '800' },
  trendAdd: {
    backgroundColor: 'rgba(249,115,22,0.16)', borderColor: COLORS.brand, borderWidth: 1,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4,
  },
  trendAddText: { color: COLORS.brand, fontSize: 11, fontWeight: '800' },

  filterRow: { gap: 8, marginBottom: 12 },
  filterPill: { backgroundColor: COLORS.surface, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
  filterPillOn: { backgroundColor: COLORS.brandDark },
  filterText: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  filterTextOn: { color: '#fff' },

  emptyBox: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 20, alignItems: 'center', gap: 10 },
  emptyText: { color: COLORS.muted, fontSize: 13, textAlign: 'center' },
  retryBtn: { backgroundColor: COLORS.brandDark, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8 },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  cartBar: {
    position: 'absolute', left: 16, right: 16, bottom: 12, backgroundColor: COLORS.brandDark,
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center', elevation: 6,
  },
  cartBarText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  cartBarAction: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
