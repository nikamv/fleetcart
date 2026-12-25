import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../lib/auth';
import { COLORS } from '../lib/theme';
import OtpInput from '../components/OtpInput';

export default function LoginScreen({ navigation }) {
  const { login, sendOtp, loginWithOtp } = useAuth();
  const [authMode, setAuthMode] = useState('OTP'); // 'OTP' | 'PASSWORD'
  const [otpSent, setOtpSent] = useState(false);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(28)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 55, friction: 9, useNativeDriver: true }),
    ]).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 1400, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1400, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [fadeAnim, slideAnim, pulseAnim]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    setError('');
    if (!email.trim().includes('@')) return setError('Enter a valid email address');
    setBusy(true);
    try {
      await sendOtp(email.trim(), 'login');
      setOtpSent(true);
      setOtp('');
      setCooldown(20);
    } catch (e) {
      setError(e.userMessage ?? 'Could not send OTP');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    if (otp.length !== 6) return setError('Enter the 6-digit OTP sent to your email');
    setBusy(true);
    try {
      await loginWithOtp({ email: email.trim(), otp });
    } catch (e) {
      setError(e.userMessage ?? 'Invalid OTP');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordLogin = async () => {
    setError('');
    if (!email.trim() || !password) return setError('Enter email and password');
    setBusy(true);
    try {
      await login({ email: email.trim(), password });
    } catch (e) {
      setError(e.userMessage ?? 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Animated.View style={[styles.hero, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <Animated.View style={[styles.logoCircle, { transform: [{ scale: pulseAnim }] }]}>
            <Ionicons name="flame" size={32} color={COLORS.brand} />
          </Animated.View>
          <Text style={styles.brand}>
            FLEET<Text style={{ color: COLORS.brand }}>CART</Text>
          </Text>
          <Text style={styles.sub}>Food, Cafe, Groceries &amp; More · Delivered Fast</Text>
        </Animated.View>

        <Animated.View style={[styles.card, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          {/* Mode Switcher */}
          <View style={styles.tabs}>
            <Pressable
              style={[styles.tab, authMode === 'OTP' && styles.tabOn]}
              onPress={() => { setAuthMode('OTP'); setError(''); }}
            >
              <Ionicons name="mail-outline" size={15} color={authMode === 'OTP' ? '#fff' : COLORS.muted} />
              <Text style={[styles.tabText, authMode === 'OTP' && styles.tabTextOn]}>Email OTP</Text>
            </Pressable>
            <Pressable
              style={[styles.tab, authMode === 'PASSWORD' && styles.tabOn]}
              onPress={() => { setAuthMode('PASSWORD'); setError(''); }}
            >
              <Ionicons name="lock-closed-outline" size={15} color={authMode === 'PASSWORD' ? '#fff' : COLORS.muted} />
              <Text style={[styles.tabText, authMode === 'PASSWORD' && styles.tabTextOn]}>Password</Text>
            </Pressable>
          </View>

          {authMode === 'OTP' ? (
            !otpSent ? (
              <>
                <Text style={styles.label}>Email Address</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="mail-outline" size={18} color={COLORS.muted} />
                  <TextInput
                    style={styles.inputInner}
                    placeholder="you@example.com"
                    placeholderTextColor={COLORS.muted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>

                {!!error && <Text style={styles.error}>{error}</Text>}

                <Pressable style={styles.btn} onPress={handleSendOtp} disabled={busy}>
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Send Login OTP →</Text>}
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.sentBanner}>
                  <Text style={styles.sentText}>6-digit OTP sent to <Text style={styles.bold}>{email.trim()}</Text></Text>
                  <Pressable onPress={() => { setOtpSent(false); setOtp(''); setError(''); }}>
                    <Text style={styles.changeLink}>Change</Text>
                  </Pressable>
                </View>

                <Text style={styles.label}>Enter Verification Code</Text>
                <OtpInput value={otp} onChange={setOtp} />

                {!!error && <Text style={styles.error}>{error}</Text>}

                <Pressable style={styles.btn} onPress={handleVerifyOtp} disabled={busy}>
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Verify & Sign In</Text>}
                </Pressable>

                <Pressable style={styles.resendBtn} onPress={handleSendOtp} disabled={cooldown > 0 || busy}>
                  <Text style={[styles.resendText, cooldown > 0 && { color: COLORS.muted }]}>
                    {cooldown > 0 ? `Resend OTP in ${cooldown}s` : 'Resend OTP'}
                  </Text>
                </Pressable>
              </>
            )
          ) : (
            <>
              <Text style={styles.label}>Email Address</Text>
              <View style={styles.inputRow}>
                <Ionicons name="mail-outline" size={18} color={COLORS.muted} />
                <TextInput
                  style={styles.inputInner}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.muted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <Text style={styles.label}>Password</Text>
              <View style={styles.inputRow}>
                <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
                <TextInput
                  style={styles.inputInner}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.muted}
                  secureTextEntry={!showPass}
                  value={password}
                  onChangeText={setPassword}
                />
                <Pressable onPress={() => setShowPass((s) => !s)} hitSlop={8}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.muted} />
                </Pressable>
              </View>

              {!!error && <Text style={styles.error}>{error}</Text>}

              <Pressable style={styles.btn} onPress={handlePasswordLogin} disabled={busy}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Sign In</Text>}
              </Pressable>
            </>
          )}

          <View style={styles.divider} />
          <Pressable style={styles.linkBtn} onPress={() => navigation.navigate('Register')}>
            <Text style={styles.linkMuted}>New to FleetCart? <Text style={styles.linkText}>Create an account →</Text></Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  hero: { alignItems: 'center', marginBottom: 24 },
  logoCircle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: 'rgba(16,185,129,0.14)', borderWidth: 1.5, borderColor: COLORS.brand,
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  brand: { fontSize: 32, fontWeight: '900', color: '#fff', letterSpacing: 1 },
  sub: { color: COLORS.muted, fontSize: 13, marginTop: 4 },
  card: {
    backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 20, padding: 20,
  },
  tabs: {
    flexDirection: 'row', backgroundColor: COLORS.bg, borderRadius: 12,
    padding: 4, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 10, borderRadius: 9,
  },
  tabOn: { backgroundColor: COLORS.brandDark },
  tabText: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  tabTextOn: { color: '#fff' },
  label: { color: COLORS.text, fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: COLORS.bg, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 12, paddingHorizontal: 12, height: 48,
  },
  inputInner: { flex: 1, color: COLORS.text, fontSize: 15 },
  sentBanner: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: 'rgba(16,185,129,0.1)', borderColor: COLORS.brandDark, borderWidth: 1,
    borderRadius: 10, padding: 10, marginBottom: 6,
  },
  sentText: { color: COLORS.text, fontSize: 12, flex: 1, paddingRight: 8 },
  bold: { fontWeight: '800', color: '#fff' },
  changeLink: { color: COLORS.brand, fontSize: 12, fontWeight: '700' },
  error: { color: COLORS.danger, fontSize: 13, marginTop: 10, fontWeight: '600' },
  btn: { backgroundColor: COLORS.brandDark, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 18 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  resendBtn: { alignItems: 'center', marginTop: 12 },
  resendText: { color: COLORS.brand, fontSize: 13, fontWeight: '700' },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 18 },
  linkBtn: { alignItems: 'center' },
  linkMuted: { color: COLORS.muted, fontSize: 13 },
  linkText: { color: COLORS.brand, fontWeight: '700' },
});
