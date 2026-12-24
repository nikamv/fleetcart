import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { calculateNutritionFromSteps, loadActivityPrefs, saveActivityPrefs } from '../lib/fitness';
import { addManualSteps, getTodaySteps } from '../lib/stepTracker';
import { COLORS } from '../lib/theme';

const GOALS = [
  { key: 'Fat loss', label: 'Fat Loss', kcal: 1800, icon: 'flame-outline' },
  { key: 'Muscle gain', label: 'Muscle Gain', kcal: 2500, icon: 'barbell-outline' },
  { key: 'Maintenance', label: 'Stay Fit', kcal: 2150, icon: 'heart-outline' },
];

export default function ProfileScreen() {
  const { user, updateUser, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [goal, setGoal] = useState(user?.goal ?? 'Muscle gain');
  const [dailyCalories, setDailyCalories] = useState(user?.dailyCalories ? String(user.dailyCalories) : '2200');
  const [steps, setSteps] = useState(8000);
  const [walkedSteps, setWalkedSteps] = useState(0);
  const [weightKg, setWeightKg] = useState(70);
  const [address, setAddress] = useState(user?.address ?? '');
  const [locationUrl, setLocationUrl] = useState(user?.locationUrl ?? '');
  const [showManualMap, setShowManualMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [isError, setIsError] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 9, useNativeDriver: true }),
    ]).start();
    loadActivityPrefs().then((p) => {
      setSteps(p.steps);
      setWeightKg(p.weightKg);
    });
    getTodaySteps().then(setWalkedSteps);
  }, [fadeAnim, slideAnim]);

  const stepPlan = calculateNutritionFromSteps({ steps, weightKg, goal });

  const initials = (fullName || user?.fullName || 'G')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const useCurrentLocation = async () => {
    setMsg('');
    setIsError(false);
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setIsError(true);
        setMsg('Location permission denied. Enable GPS or paste a Maps link.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = pos.coords;
      const url = `https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;
      setLocationUrl(url);

      const geo = await Location.reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
      if (geo?.[0]) {
        const g = geo[0];
        const formatted = [g.name, g.street, g.district, g.city, g.postalCode].filter(Boolean).join(', ');
        if (formatted && !address.trim()) setAddress(formatted);
      }
      setMsg('GPS pin captured! Tap Save Profile to update.');
    } catch {
      setIsError(true);
      setMsg('Could not detect GPS. Please turn on device Location.');
    } finally {
      setLocating(false);
    }
  };

  const adjustKcal = (delta) => {
    const cur = Number(dailyCalories || 2000);
    const next = Math.min(5000, Math.max(1000, cur + delta));
    setDailyCalories(String(next));
  };

  const save = async () => {
    setBusy(true);
    setMsg('');
    setIsError(false);
    try {
      const res = await api.patch('/customer/me', {
        fullName: fullName.trim() || undefined,
        phone: phone.trim() || null,
        goal: goal.trim() || null,
        dailyCalories: dailyCalories ? Number(dailyCalories) : null,
        address: address.trim() || null,
        locationUrl: locationUrl.trim() || null,
      });
      await saveActivityPrefs({ steps, weightKg });
      await updateUser(res.data.data.user);
      setMsg('Profile & delivery details saved!');
    } catch (e) {
      setIsError(true);
      setMsg(e.userMessage ?? 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
        {/* Profile Header Card */}
        <View style={styles.heroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || 'G'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{fullName || user?.fullName}</Text>
            <Text style={styles.email}>{user?.email}</Text>
            <View style={styles.badgeRow}>
              <View style={styles.goalBadge}>
                <Ionicons name="flame" size={12} color={COLORS.brand} />
                <Text style={styles.goalBadgeText}>{goal || 'Fitness'} · {dailyCalories || 2200} kcal</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Personal Info */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="person-circle-outline" size={18} color={COLORS.brand} />
            <Text style={styles.sectionTitle}>Personal Details</Text>
          </View>

          <Text style={styles.label}>Full Name</Text>
          <View style={styles.inputRow}>
            <Ionicons name="person-outline" size={17} color={COLORS.muted} />
            <TextInput style={styles.inputInner} value={fullName} onChangeText={setFullName} placeholder="Your name" placeholderTextColor={COLORS.muted} />
          </View>

          <Text style={styles.label}>Mobile Number</Text>
          <View style={styles.inputRow}>
            <Ionicons name="call-outline" size={17} color={COLORS.muted} />
            <TextInput style={styles.inputInner} value={phone} onChangeText={setPhone} placeholder="9876543210" placeholderTextColor={COLORS.muted} keyboardType="phone-pad" />
          </View>
        </View>

        {/* Delivery Location Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="location-outline" size={18} color={COLORS.brand} />
            <Text style={styles.sectionTitle}>Delivery Address & GPS Pin</Text>
          </View>

          <View style={[styles.pinBox, locationUrl ? styles.pinBoxActive : null]}>
            <View style={styles.pinIconWrap}>
              <Ionicons name={locationUrl ? 'checkmark-circle' : 'navigate-circle-outline'} size={24} color={locationUrl ? COLORS.brand : COLORS.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pinTitle}>{locationUrl ? 'GPS Location Pinned' : 'No GPS Pin Saved Yet'}</Text>
              <Text style={styles.pinSub}>
                {locationUrl
                  ? 'Delivery partner can navigate directly to your pinned spot'
                  : 'Tap below to capture your exact delivery location'}
              </Text>
            </View>
          </View>

          <View style={styles.locActions}>
            <Pressable style={styles.gpsBtn} onPress={useCurrentLocation} disabled={locating}>
              {locating ? (
                <ActivityIndicator color={COLORS.brand} size="small" />
              ) : (
                <>
                  <Ionicons name="locate" size={16} color={COLORS.brand} />
                  <Text style={styles.gpsText}>{locationUrl ? 'Update GPS Pin' : 'Detect Current Location'}</Text>
                </>
              )}
            </Pressable>
            {!!locationUrl && (
              <Pressable style={styles.mapBtn} onPress={() => Linking.openURL(locationUrl).catch(() => {})}>
                <Ionicons name="map-outline" size={16} color="#fff" />
                <Text style={styles.mapText}>View Map</Text>
              </Pressable>
            )}
          </View>

          <Text style={styles.label}>Complete Address (Flat / Building / Landmark)</Text>
          <TextInput
            style={styles.textArea}
            multiline
            value={address}
            onChangeText={setAddress}
            placeholder="Flat / House No, Building, Street, Landmark, City"
            placeholderTextColor={COLORS.muted}
          />

          <Pressable onPress={() => setShowManualMap((s) => !s)} style={styles.manualToggle}>
            <Text style={styles.manualToggleText}>
              {showManualMap ? 'Hide manual Google Maps link' : 'Or paste a Google Maps link manually'}
            </Text>
          </Pressable>
          {showManualMap && (
            <View style={[styles.inputRow, { marginTop: 6 }]}>
              <Ionicons name="link-outline" size={17} color={COLORS.muted} />
              <TextInput
                style={styles.inputInner}
                value={locationUrl}
                onChangeText={setLocationUrl}
                placeholder="https://maps.google.com/?q=..."
                placeholderTextColor={COLORS.muted}
                autoCapitalize="none"
              />
            </View>
          )}
        </View>

        {/* Fitness Target Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="fitness-outline" size={18} color={COLORS.brand} />
            <Text style={styles.sectionTitle}>Fitness & Calorie Target</Text>
          </View>

          <Text style={styles.label}>Select Goal</Text>
          <View style={styles.goalRow}>
            {GOALS.map((g) => {
              const on = goal.toLowerCase() === g.key.toLowerCase();
              return (
                <Pressable
                  key={g.key}
                  style={[styles.goalChip, on && styles.goalChipOn]}
                  onPress={() => { setGoal(g.key); setDailyCalories(String(g.kcal)); }}
                >
                  <Ionicons name={g.icon} size={15} color={on ? COLORS.brand : COLORS.muted} />
                  <Text style={[styles.goalText, on && styles.goalTextOn]}>{g.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Daily Calorie Target (kcal)</Text>
          <View style={styles.kcalRow}>
            <Pressable style={styles.kcalBtn} onPress={() => adjustKcal(-100)}>
              <Text style={styles.kcalBtnText}>-100</Text>
            </Pressable>
            <TextInput
              style={styles.kcalInput}
              value={dailyCalories}
              onChangeText={setDailyCalories}
              keyboardType="numeric"
              placeholder="2200"
              placeholderTextColor={COLORS.muted}
            />
            <Pressable style={styles.kcalBtn} onPress={() => adjustKcal(100)}>
              <Text style={styles.kcalBtnText}>+100</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>Daily Walk Steps & Body Weight</Text>
          <View style={styles.stepChipRow}>
            {[5000, 8000, 10000, 12000].map((s) => {
              const on = steps === s;
              return (
                <Pressable key={s} onPress={() => setSteps(s)} style={[styles.stepChip, on && styles.stepChipOn]}>
                  <Text style={[styles.stepChipText, on && styles.stepChipTextOn]}>{(s / 1000).toFixed(0)}k steps</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.dualRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniLabel}>Steps / Day</Text>
              <View style={styles.miniStepper}>
                <Pressable onPress={() => setSteps((v) => Math.max(1000, v - 1000))} style={styles.miniBtn}><Text style={styles.miniBtnText}>-</Text></Pressable>
                <Text style={styles.miniVal}>{steps.toLocaleString()}</Text>
                <Pressable onPress={() => setSteps((v) => Math.min(30000, v + 1000))} style={styles.miniBtn}><Text style={styles.miniBtnText}>+</Text></Pressable>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniLabel}>Weight (kg)</Text>
              <View style={styles.miniStepper}>
                <Pressable onPress={() => setWeightKg((v) => Math.max(40, v - 2))} style={styles.miniBtn}><Text style={styles.miniBtnText}>-</Text></Pressable>
                <Text style={styles.miniVal}>{weightKg} kg</Text>
                <Pressable onPress={() => setWeightKg((v) => Math.min(160, v + 2))} style={styles.miniBtn}><Text style={styles.miniBtnText}>+</Text></Pressable>
              </View>
            </View>
          </View>

          <View style={styles.stepPlanBox}>
            <View style={styles.walkHeadRow}>
              <Text style={styles.stepPlanTitle}>
                🚶 Today: {walkedSteps.toLocaleString()} / {stepPlan.steps.toLocaleString()} steps
              </Text>
              <Pressable
                style={styles.walkAddBtn}
                onPress={async () => {
                  const next = await addManualSteps(1000, goal);
                  setWalkedSteps(next);
                }}
              >
                <Text style={styles.walkAddText}>+1k Walk</Text>
              </Pressable>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.min(100, Math.round((walkedSteps / Math.max(1, stepPlan.steps)) * 100))}%` }]} />
            </View>
            <Text style={styles.stepPlanSub}>
              Target burn: ~{stepPlan.burnKcal} kcal · Need: {stepPlan.recommendedKcal} kcal · {stepPlan.proteinG}g Protein
            </Text>
            <Pressable
              style={styles.applyPlanBtn}
              onPress={() => {
                setDailyCalories(String(stepPlan.recommendedKcal));
                saveActivityPrefs({ steps, weightKg });
                setIsError(false);
                setMsg(`Applied ${stepPlan.recommendedKcal} kcal (${stepPlan.proteinG}g protein) — tap Save Changes!`);
              }}
            >
              <Text style={styles.applyPlanText}>Apply Recommended Target</Text>
            </Pressable>
          </View>
        </View>

        {!!msg && (
          <View style={[styles.msgBanner, isError && styles.msgBannerErr]}>
            <Ionicons name={isError ? 'alert-circle' : 'checkmark-circle'} size={18} color={isError ? COLORS.danger : COLORS.brand} />
            <Text style={[styles.msgText, isError && { color: COLORS.danger }]}>{msg}</Text>
          </View>
        )}

        <View style={styles.actionRow}>
          <Pressable style={styles.logoutBtn} onPress={logout}>
            <Ionicons name="log-out-outline" size={16} color={COLORS.danger} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>

          <Pressable style={styles.saveBtn} onPress={save} disabled={busy}>
            {busy ? <ActivityIndicator color="#fff" size="small" /> : (
              <>
                <Ionicons name="checkmark-circle-outline" size={16} color="#fff" />
                <Text style={styles.btnText}>Save Changes</Text>
              </>
            )}
          </Pressable>
        </View>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 40 },
  heroCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 18, padding: 16, marginBottom: 14,
  },
  avatar: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: 'rgba(16,185,129,0.16)', borderColor: COLORS.brand, borderWidth: 1.5,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: COLORS.brand, fontSize: 20, fontWeight: '900' },
  name: { color: '#fff', fontSize: 19, fontWeight: '800' },
  email: { color: COLORS.muted, fontSize: 13, marginTop: 2 },
  badgeRow: { flexDirection: 'row', marginTop: 8 },
  goalBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(16,185,129,0.12)', borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  goalBadgeText: { color: COLORS.brand, fontSize: 11, fontWeight: '700' },

  sectionCard: {
    backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 18, padding: 16, marginBottom: 14,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  sectionTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
  label: { color: COLORS.muted, fontSize: 11, fontWeight: '700', marginBottom: 6, marginTop: 12, textTransform: 'uppercase', letterSpacing: 0.6 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: COLORS.bg, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 12, paddingHorizontal: 12, height: 46,
  },
  inputInner: { flex: 1, color: COLORS.text, fontSize: 14 },
  textArea: {
    backgroundColor: COLORS.bg, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10,
    color: COLORS.text, fontSize: 14, minHeight: 74, textAlignVertical: 'top',
  },

  pinBox: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: COLORS.bg, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 12, padding: 12, marginTop: 8,
  },
  pinBoxActive: { borderColor: COLORS.brandDark, backgroundColor: 'rgba(16,185,129,0.08)' },
  pinIconWrap: { width: 32, alignItems: 'center' },
  pinTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  pinSub: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  locActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  gpsBtn: {
    flex: 1, flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center',
    borderColor: COLORS.brand, borderWidth: 1, borderRadius: 12, paddingVertical: 11,
    backgroundColor: 'rgba(16,185,129,0.1)',
  },
  gpsText: { color: COLORS.brand, fontWeight: '700', fontSize: 13 },
  mapBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderColor: COLORS.border, borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 14, backgroundColor: COLORS.bg,
  },
  mapText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  manualToggle: { marginTop: 10 },
  manualToggleText: { color: COLORS.muted, fontSize: 12, textDecorationLine: 'underline' },

  goalRow: { flexDirection: 'row', gap: 8 },
  goalChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.bg,
    borderRadius: 10, paddingVertical: 10,
  },
  goalChipOn: { borderColor: COLORS.brand, backgroundColor: 'rgba(16,185,129,0.12)' },
  goalText: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  goalTextOn: { color: COLORS.brand },

  kcalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kcalBtn: {
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.bg,
    borderRadius: 12, paddingHorizontal: 14, height: 46, justifyContent: 'center',
  },
  kcalBtnText: { color: COLORS.brand, fontWeight: '800', fontSize: 13 },
  kcalInput: {
    flex: 1, textAlign: 'center', height: 46,
    backgroundColor: COLORS.bg, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 12, color: '#fff', fontSize: 16, fontWeight: '800',
  },
  stepChipRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  stepChip: {
    flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 8,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.bg,
  },
  stepChipOn: { borderColor: COLORS.brand, backgroundColor: 'rgba(16,185,129,0.12)' },
  stepChipText: { color: COLORS.muted, fontSize: 11, fontWeight: '700' },
  stepChipTextOn: { color: COLORS.brand },
  dualRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  miniLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '600', marginBottom: 4 },
  miniStepper: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: COLORS.bg, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 10, paddingHorizontal: 8, height: 40,
  },
  miniBtn: { width: 26, height: 26, justifyContent: 'center', alignItems: 'center' },
  miniBtnText: { color: COLORS.brand, fontSize: 16, fontWeight: '800' },
  miniVal: { color: '#fff', fontSize: 13, fontWeight: '700' },
  stepPlanBox: {
    backgroundColor: 'rgba(16,185,129,0.08)', borderColor: COLORS.brandDark, borderWidth: 1,
    borderRadius: 12, padding: 12, gap: 6,
  },
  stepPlanTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  walkHeadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  walkAddBtn: { borderColor: COLORS.brand, borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  walkAddText: { color: COLORS.brand, fontSize: 11, fontWeight: '700' },
  progressTrack: { height: 6, backgroundColor: COLORS.bg, borderRadius: 4, overflow: 'hidden', marginVertical: 4 },
  progressFill: { height: '100%', backgroundColor: COLORS.brand, borderRadius: 4 },
  stepPlanSub: { color: COLORS.brand, fontSize: 12, fontWeight: '600' },
  applyPlanBtn: {
    alignSelf: 'flex-start', backgroundColor: COLORS.brandDark, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 7, marginTop: 4,
  },
  applyPlanText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  msgBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(16,185,129,0.12)', borderColor: COLORS.brandDark, borderWidth: 1,
    borderRadius: 12, padding: 12, marginBottom: 12,
  },
  msgBannerErr: { backgroundColor: 'rgba(239,68,68,0.12)', borderColor: COLORS.danger },
  msgText: { color: COLORS.brand, fontSize: 13, fontWeight: '600', flex: 1 },

  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 6 },
  saveBtn: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 16,
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  logoutBtn: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    borderColor: COLORS.border, borderWidth: 1, borderRadius: 10,
    paddingVertical: 11, paddingHorizontal: 16, backgroundColor: COLORS.surface,
  },
  logoutText: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
});
