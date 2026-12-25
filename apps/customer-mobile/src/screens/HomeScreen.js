import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, Dimensions, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, resolveMediaUrl } from '../lib/api';
import { useCart } from '../lib/cart';
import { COLORS } from '../lib/theme';
import ProductCard from '../components/ProductCard';
import ProductCustomizerModal from '../components/ProductCustomizerModal';

const FILTERS = ['All', 'Food', 'Cafe', 'Pizza', 'Snacks', 'Hotel', 'Grocery', 'Diet'];
const AD_WIDTH = Dimensions.get('window').width - 32;

export default function HomeScreen({ navigation }) {
  const { addItem, itemCount, totalPrice } = useCart();
  const [products, setProducts] = useState([]);
  const [ads, setAds] = useState([]);
  const [adDismissed, setAdDismissed] = useState(false);
  const [adIdx, setAdIdx] = useState(0);
  const adScrollRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoadError('');
    try {
      const [prodRes, adsRes] = await Promise.all([
        api.get('/customer/products', {
          params: { type: 'B2C', ...(search.trim() ? { q: search.trim() } : {}) },
        }),
        api.get('/customer/ads', { params: { placement: 'HOME_TOP' } }).catch(() => ({ data: { data: [] } })),
      ]);
      setProducts(prodRes.data.data ?? []);
      setAds(adsRes.data?.data ?? []);
    } catch (e) {
      setLoadError(e.userMessage ?? 'Could not load products');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useFocusEffect(useCallback(() => { loadProducts(); }, [loadProducts]));

  // Auto-advance scheduled ads carousel using each ad's durationSeconds
  useEffect(() => {
    if (adDismissed || ads.length <= 1) return undefined;
    const activeAd = ads[adIdx % ads.length];
    const ms = Math.max(2, Number(activeAd?.durationSeconds || 5)) * 1000;
    const timer = setTimeout(() => {
      const next = (adIdx + 1) % ads.length;
      setAdIdx(next);
      adScrollRef.current?.scrollTo({ x: next * AD_WIDTH, animated: true });
    }, ms);
    return () => clearTimeout(timer);
  }, [ads, adIdx, adDismissed]);

  const offerCards = useMemo(() => {
    return products
      .filter((p) => Number(p.discountPercent ?? 0) > 0 && !p.isSoldOut && Number(p.stockQty ?? 0) > 0)
      .slice(0, 6)
      .map((p) => ({
        id: `deal-${p.id}`,
        tag: `${Number(p.discountPercent)}% OFF`,
        title: p.name,
        sub: `${p.kitchen?.name ?? 'Branch'} · ₹${Number(p.discountedPrice ?? p.basePrice).toFixed(0)}`,
        bg: '#2b1608',
        accent: COLORS.brand,
        onPress: () => setSelectedProduct(p),
      }));
  }, [products]);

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

        {/* Scheduled Super Admin Ads Carousel */}
        {!adDismissed && ads.length > 0 && (
          <View style={styles.adWrap}>
            <ScrollView
              ref={adScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / AD_WIDTH);
                if (Number.isFinite(idx)) setAdIdx(idx);
              }}
            >
              {ads.map((ad) => {
                const img = resolveMediaUrl(ad.imageUrl);
                return (
                  <Pressable
                    key={ad.id}
                    onPress={() => ad.linkUrl && Linking.openURL(ad.linkUrl).catch(() => {})}
                    style={[styles.adSlide, { width: AD_WIDTH }]}
                  >
                    {!!img && <Image source={{ uri: img }} style={styles.adImg} resizeMode="cover" />}
                    <View style={styles.adOverlay}>
                      <Text style={styles.adTitle} numberOfLines={1}>{ad.title}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable style={styles.adCloseBtn} onPress={() => setAdDismissed(true)} hitSlop={8}>
              <Ionicons name="close" size={16} color="#fff" />
            </Pressable>
            {ads.length > 1 && (
              <View style={styles.adDots}>
                {ads.map((ad, i) => (
                  <View key={ad.id} style={[styles.adDot, i === adIdx % ads.length && styles.adDotOn]} />
                ))}
              </View>
            )}
          </View>
        )}

        {/* Offers Carousel */}
        {offerCards.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.offerCarousel}>
            {offerCards.map((c) => (
              <Pressable key={c.id} onPress={c.onPress} style={[styles.offerCard, { backgroundColor: c.bg }]}>
                <Text style={[styles.offerTag, { color: c.accent }]}>{c.tag}</Text>
                <Text style={styles.offerTitle} numberOfLines={1}>{c.title}</Text>
                <Text style={styles.offerSub} numberOfLines={1}>{c.sub}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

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
                const thumb = resolveMediaUrl(item.images?.[0]);
                return (
                  <Pressable key={item.id} onPress={() => setSelectedProduct(item)} style={styles.trendCard}>
                    {thumb ? (
                      <Image source={{ uri: thumb }} style={styles.trendImg} resizeMode="cover" />
                    ) : (
                      <View style={styles.trendImgPlaceholder}>
                        <Ionicons name="image-outline" size={22} color={COLORS.muted} />
                      </View>
                    )}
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
                const finalPrice = Number(item.discountedPrice ?? item.basePrice ?? 0);
                const thumb = resolveMediaUrl(item.images?.[0]);
                return (
                  <Pressable key={item.id} onPress={() => setSelectedProduct(item)} style={styles.trendCard}>
                    {thumb ? (
                      <Image source={{ uri: thumb }} style={styles.trendImg} resizeMode="cover" />
                    ) : (
                      <View style={styles.trendImgPlaceholder}>
                        <Ionicons name="image-outline" size={22} color={COLORS.muted} />
                      </View>
                    )}
                    <Text style={styles.trendName} numberOfLines={1}>{item.name}</Text>
                    {!!item.kitchen?.name && <Text style={styles.trendBranch} numberOfLines={1}>{item.kitchen.name}</Text>}
                    <View style={styles.trendFoot}>
                      <Text style={styles.trendPrice}>₹{finalPrice.toFixed(0)}</Text>
                      <Pressable style={styles.trendAdd} onPress={() => addItem({
                        productId: item.id,
                        name: item.name,
                        quantity: 1,
                        optionIds: [],
                        optionNames: [],
                        unitPrice: finalPrice,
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
                <ProductCard key={item.id} item={item} onCustomize={setSelectedProduct} onQuickAdd={addItem} />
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

  adWrap: { marginHorizontal: 16, marginBottom: 14, borderRadius: 14, overflow: 'hidden', position: 'relative', backgroundColor: COLORS.surface },
  adSlide: { height: 140, position: 'relative' },
  adImg: { width: '100%', height: '100%' },
  adOverlay: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 12, paddingVertical: 6 },
  adTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  adCloseBtn: { position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center' },
  adDots: { position: 'absolute', bottom: 8, right: 12, flexDirection: 'row', gap: 5 },
  adDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  adDotOn: { backgroundColor: COLORS.brand, width: 14 },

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
  trendImg: { width: '100%', height: 92, borderRadius: 10, marginBottom: 8, backgroundColor: COLORS.bg },
  trendImgPlaceholder: { width: '100%', height: 92, borderRadius: 10, marginBottom: 8, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center' },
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
