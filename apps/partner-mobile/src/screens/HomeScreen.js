import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { initPartnerAlerts, notifyNewOffer, startRingtone, stopRingtone } from '../lib/ringtone';
import { COLORS } from '../lib/theme';

export default function HomeScreen() {
  const { user, setUser, refreshProfile, logout } = useAuth();
  const [offers, setOffers] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [isRinging, setIsRinging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const seenOfferIds = useRef(new Set());
  const mutedRef = useRef(false);

  useEffect(() => {
    initPartnerAlerts();
    return () => stopRingtone();
  }, []);

  const loadOffers = useCallback(async () => {
    try {
      const res = await api.get('/partner/offers');
      const nextOffers = res.data.data?.offers ?? [];
      const nextActive = res.data.data?.activeOrder ?? null;
      setOffers(nextOffers);
      setActiveOrder(nextActive);

      if (nextActive || nextOffers.length === 0) {
        stopRingtone();
        setIsRinging(false);
        mutedRef.current = false;
      } else {
        const hasNew = nextOffers.some((o) => !seenOfferIds.current.has(o.orderId));
        if (hasNew) {
          mutedRef.current = false;
          nextOffers.forEach((o) => {
            if (!seenOfferIds.current.has(o.orderId)) {
              seenOfferIds.current.add(o.orderId);
              notifyNewOffer(o);
            }
          });
        }
        if (!mutedRef.current) {
          startRingtone();
          setIsRinging(true);
        }
      }
    } catch {
      // keep existing state
    } finally {
      setRefreshing(false);
    }
  }, []);

  const silenceRingtone = () => {
    mutedRef.current = true;
    stopRingtone();
    setIsRinging(false);
  };

  useFocusEffect(
    useCallback(() => {
      if (!user?.isApproved || !user?.isOnline) {
        return undefined;
      }
      loadOffers();
      const timer = setInterval(loadOffers, 10000);
      return () => clearInterval(timer);
    }, [loadOffers, user?.isApproved, user?.isOnline]),
  );

  // GPS heartbeat while partner is online
  useEffect(() => {
    if (!user?.isOnline) return undefined;
    let active = true;

    const sendHeartbeat = async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted' || !active) return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!active) return;
        await api.patch('/partner/location', {
          currentLat: pos.coords.latitude,
          currentLng: pos.coords.longitude,
        });
      } catch {
        // ignore transient GPS failure
      }
    };

    sendHeartbeat();
    const hb = setInterval(sendHeartbeat, 15000);
    return () => {
      active = false;
      clearInterval(hb);
    };
  }, [user?.isOnline]);

  const toggleDuty = async (nextVal) => {
    setError('');
    try {
      let coords = {};
      if (nextVal) {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
          if (pos) coords = { currentLat: pos.coords.latitude, currentLng: pos.coords.longitude };
        }
      }
      const res = await api.patch('/partner/status', { isOnline: nextVal, ...coords });
      setUser(res.data.data.user);
    } catch (e) {
      setError(e.userMessage ?? 'Could not update duty status');
    }
  };

  const acceptOffer = async (orderId) => {
    silenceRingtone();
    setBusy(true);
    setError('');
    try {
      await api.post(`/partner/offers/${orderId}/accept`);
      await loadOffers();
    } catch (e) {
      setError(e.userMessage ?? 'Order already claimed');
      await loadOffers();
    } finally {
      setBusy(false);
    }
  };

  const rejectOffer = async (orderId) => {
    silenceRingtone();
    try {
      await api.post(`/partner/offers/${orderId}/reject`);
      await loadOffers();
    } catch {
      // ignore
    }
  };

  const updateStage = async (stage) => {
    if (!activeOrder) return;
    if (stage === 'DELIVERED' && otpInput.trim().length < 4) {
      Alert.alert('OTP Required', 'Ask the customer for the 4-digit delivery OTP');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.patch(`/partner/orders/${activeOrder.id}/stage`, {
        stage,
        ...(stage === 'DELIVERED' ? { deliveryOtp: otpInput.trim() } : {}),
      });
      setOtpInput('');
      await loadOffers();
    } catch (e) {
      setError(e.userMessage ?? 'Failed to update stage');
    } finally {
      setBusy(false);
    }
  };

  const openMaps = (address, lat, lng) => {
    const query = lat != null && lng != null ? `${lat},${lng}` : encodeURIComponent(address || '');
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`).catch(() => {});
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadOffers(); }} tintColor={COLORS.brand} />}
    >
      {/* Duty Status Header */}
      <View style={styles.dutyCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{user?.fullName}</Text>
          <Text style={styles.sub}>
            {user?.vehicleType || 'Bike'}{user?.vehicleNumber ? ` · ${user.vehicleNumber}` : ''}
          </Text>
          {!user?.isApproved && (
            <View style={{ marginTop: 6, gap: 6 }}>
              <Text style={styles.pendingTxt}>Pending Super Admin Approval</Text>
              <Pressable onPress={() => refreshProfile().catch(() => {})} style={styles.refreshBtn}>
                <Text style={styles.refreshBtnTxt}>Refresh Status</Text>
              </Pressable>
            </View>
          )}
        </View>
        <View style={styles.switchCol}>
          <Text style={[styles.statusLbl, { color: user?.isOnline ? COLORS.success : COLORS.muted }]}>
            {user?.isOnline ? 'ONLINE' : 'OFFLINE'}
          </Text>
          <Switch value={!!user?.isOnline} onValueChange={toggleDuty} trackColor={{ true: COLORS.brandDark, false: '#3f3f46' }} />
        </View>
      </View>

      {!!error && <Text style={styles.err}>{error}</Text>}

      {/* Active Assigned Order */}
      {activeOrder && (
        <View style={styles.activeCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.activeTitle}>Active Delivery #{activeOrder.id.slice(0, 8)}</Text>
            <Text style={styles.stageBadge}>{activeOrder.status.replaceAll('_', ' ')}</Text>
          </View>

          <View style={styles.addrBox}>
            <Text style={styles.addrLabel}>PICKUP BRANCH</Text>
            <Text style={styles.addrVal}>{activeOrder.kitchen?.name}</Text>
            <Text style={styles.addrSub}>{activeOrder.kitchen?.addressLine || activeOrder.kitchen?.city || ''}</Text>
            <Pressable style={styles.mapBtn} onPress={() => openMaps(activeOrder.kitchen?.addressLine, activeOrder.kitchen?.latitude, activeOrder.kitchen?.longitude)}>
              <Ionicons name="navigate" size={14} color={COLORS.sky} />
              <Text style={styles.mapTxt}>Navigate to Branch</Text>
            </Pressable>
          </View>

          <View style={styles.addrBox}>
            <Text style={styles.addrLabel}>DROP CUSTOMER</Text>
            <Text style={styles.addrVal}>{activeOrder.customer?.fullName} ({activeOrder.customer?.phone || '-'})</Text>
            <Text style={styles.addrSub}>{activeOrder.deliveryAddress}</Text>
            <Pressable style={styles.mapBtn} onPress={() => openMaps(activeOrder.deliveryAddress, activeOrder.deliveryLat, activeOrder.deliveryLng)}>
              <Ionicons name="navigate" size={14} color={COLORS.sky} />
              <Text style={styles.mapTxt}>Navigate to Customer</Text>
            </Pressable>
          </View>

          {['CONFIRMED', 'PREPARING'].includes(activeOrder.status) && (
            <Pressable style={styles.primaryBtn} onPress={() => updateStage('PICKED_UP')} disabled={busy}>
              <Text style={styles.primaryBtnTxt}>Mark Picked Up</Text>
            </Pressable>
          )}
          {activeOrder.status === 'PICKED_UP' && (
            <Pressable style={styles.primaryBtn} onPress={() => updateStage('OUT_FOR_DELIVERY')} disabled={busy}>
              <Text style={styles.primaryBtnTxt}>Start Delivery (Out for Delivery)</Text>
            </Pressable>
          )}
          {activeOrder.status === 'OUT_FOR_DELIVERY' && (
            <View style={{ gap: 10 }}>
              <TextInput
                style={styles.otpInput}
                value={otpInput}
                onChangeText={setOtpInput}
                placeholder="Enter 4-digit Customer Delivery OTP"
                placeholderTextColor={COLORS.muted}
                keyboardType="number-pad"
                maxLength={6}
              />
              <Pressable style={styles.primaryBtn} onPress={() => updateStage('DELIVERED')} disabled={busy}>
                <Text style={styles.primaryBtnTxt}>Verify OTP & Complete Delivery</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* Incoming Dispatch Pings */}
      {!activeOrder && (
        <View style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Incoming Order Alerts ({offers.length})</Text>
            {isRinging && (
              <Pressable style={styles.muteBtn} onPress={silenceRingtone}>
                <Ionicons name="volume-mute" size={14} color={COLORS.amber} />
                <Text style={styles.muteBtnTxt}>Stop Ring</Text>
              </Pressable>
            )}
          </View>
          {offers.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="radio-outline" size={28} color={COLORS.muted} />
              <Text style={styles.emptyTxt}>
                {user?.isOnline ? 'Listening for nearby orders...' : 'Go ONLINE to receive nearby delivery pings.'}
              </Text>
            </View>
          ) : (
            offers.map((o) => (
              <View key={o.dispatchId} style={styles.offerCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.offerPayout}>Earn ₹{o.payoutAmount.toFixed(0)}</Text>
                  {o.distanceKm != null && <Text style={styles.distBadge}>{o.distanceKm} km away</Text>}
                </View>
                <Text style={styles.offerMeta}>Pickup: {o.kitchen?.name} ({o.kitchen?.city || ''})</Text>
                <Text style={styles.offerMeta}>Drop: {o.deliveryAddress}</Text>
                <Text style={styles.offerMeta}>Payment: {o.paymentMethod} · Order Total ₹{o.totalAmount.toFixed(0)}</Text>
                <View style={styles.offerActions}>
                  <Pressable style={styles.rejectBtn} onPress={() => rejectOffer(o.orderId)}>
                    <Text style={styles.rejectTxt}>Skip</Text>
                  </Pressable>
                  <Pressable style={styles.acceptBtn} onPress={() => acceptOffer(o.orderId)} disabled={busy}>
                    <Text style={styles.acceptTxt}>Accept Order</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>
      )}

      <Pressable style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutTxt}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  dutyCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  name: { color: '#fff', fontSize: 17, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  pendingTxt: { color: COLORS.amber, fontSize: 12, fontWeight: '700' },
  refreshBtn: { alignSelf: 'flex-start', borderRadius: 8, borderWidth: 1, borderColor: COLORS.amber, paddingHorizontal: 10, paddingVertical: 4 },
  refreshBtnTxt: { color: COLORS.amber, fontSize: 11, fontWeight: '700' },
  switchCol: { alignItems: 'center', gap: 4 },
  statusLbl: { fontSize: 11, fontWeight: '800' },
  err: { color: COLORS.danger, fontSize: 13, backgroundColor: 'rgba(239,68,68,0.1)', padding: 10, borderRadius: 10 },
  sectionTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  muteBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, borderWidth: 1, borderColor: COLORS.amber, backgroundColor: 'rgba(245, 158, 11, 0.14)', paddingHorizontal: 10, paddingVertical: 5 },
  muteBtnTxt: { color: COLORS.amber, fontSize: 11, fontWeight: '800' },
  emptyBox: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 28, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: COLORS.border },
  emptyTxt: { color: COLORS.muted, fontSize: 13, textAlign: 'center' },
  offerCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 16, gap: 8, borderWidth: 1, borderColor: COLORS.brandDark },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  offerPayout: { color: COLORS.brand, fontSize: 20, fontWeight: '900' },
  distBadge: { color: COLORS.sky, fontSize: 12, fontWeight: '700' },
  offerMeta: { color: COLORS.text, fontSize: 13 },
  offerActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  rejectBtn: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  rejectTxt: { color: COLORS.muted, fontWeight: '700' },
  acceptBtn: { flex: 2, backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  acceptTxt: { color: '#fff', fontWeight: '800' },
  activeCard: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: COLORS.brand },
  activeTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  stageBadge: { color: COLORS.amber, fontSize: 11, fontWeight: '800' },
  addrBox: { backgroundColor: COLORS.bg, borderRadius: 10, padding: 12, gap: 4 },
  addrLabel: { color: COLORS.muted, fontSize: 10, fontWeight: '800' },
  addrVal: { color: '#fff', fontSize: 14, fontWeight: '700' },
  addrSub: { color: COLORS.muted, fontSize: 12 },
  mapBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  mapTxt: { color: COLORS.sky, fontSize: 12, fontWeight: '700' },
  otpInput: { backgroundColor: COLORS.bg, color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: COLORS.amber, textAlign: 'center', fontSize: 16, fontWeight: '700', letterSpacing: 4 },
  primaryBtn: { backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  primaryBtnTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
  logoutBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 12 },
  logoutTxt: { color: COLORS.muted, fontSize: 13, fontWeight: '600' },
});
