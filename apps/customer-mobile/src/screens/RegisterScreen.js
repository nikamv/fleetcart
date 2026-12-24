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

const GOALS = [
  { key: 'Fat loss', label: 'Fat Loss', kcal: '1800', icon: 'flame-outline' },
  { key: 'Muscle gain', label: 'Muscle Gain', kcal: '2500', icon: 'barbell-outline' },
  { key: 'Maintenance', label: 'Stay Fit', kcal: '2150', icon: 'heart-outline' },
];

export default function RegisterScreen({ navigation }) {
  const { sendOtp, registerWithOtp } = useAuth();
  const [step, setStep] = useState(1); // 1: details, 2: OTP verify
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [goal, setGoal] = useState('Muscle gain');
  const [dailyCalories, setDailyCalories] = useState('2500');
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    fadeAnim.setValue(0);
    slideAnim.setValue(20);
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 380, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 9, useNativeDriver: true }),
    ]).start();
  }, [step, fadeAnim, slideAnim]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    setError('');
    if (!fullName.trim() || !email.trim().includes('@') || password.length < 8) {
      return setError('Enter your name, valid email, and password (min 8 chars)');
    }
    setBusy(true);
    try {
      await sendOtp(email.trim(), 'register');
      setStep(2);
      setOtp('');
      setCooldown(20);
    } catch (e) {
      setError(e.userMessage ?? 'Could not send verification OTP');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyAndCreate = async () => {
    setError('');
    if (otp.length !== 6) return setError('Enter the 6-digit OTP sent to your email');
    setBusy(true);
    try {
      await registerWithOtp({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || null,
        goal: goal.trim() || null,
        dailyCalories: dailyCalories ? Number(dailyCalories) : null,
        otp,
      });
    } catch (e) {
      setError(e.userMessage ?? 'Verification failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Animated.View style={[styles.header, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.stepPill}>
            <Text style={styles.stepText}>STEP {step} OF 2</Text>
          </View>
          <Text style={styles.title}>{step === 1 ? 'Create Your Account' : 'Verify Your Email'}</Text>
          <Text style={styles.sub}>
            {step === 1
              ? 'Personalize your fitness goal and daily calorie target.'
              : `We sent a 6-digit code to ${email.trim()}`}
          </Text>
        </Animated.View>

        <Animated.View style={[styles.card, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          {step === 1 ? (
            <>
              <Text style={styles.label}>Full Name *</Text>
              <View style={styles.inputRow}>
                <Ionicons name="person-outline" size={18} color={COLORS.muted} />
                <TextInput style={styles.inputInner} value={fullName} onChangeText={setFullName} placeholder="Vaibhav" placeholderTextColor={COLORS.muted} />
              </View>

              <Text style={styles.label}>Email Address *</Text>
              <View style={styles.inputRow}>
                <Ionicons name="mail-outline" size={18} color={COLORS.muted} />
                <TextInput style={styles.inputInner} value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={COLORS.muted} autoCapitalize="none" keyboardType="email-address" />
              </View>

              <Text style={styles.label}>Phone Number</Text>
              <View style={styles.inputRow}>
                <Ionicons name="call-outline" size={18} color={COLORS.muted} />
                <TextInput style={styles.inputInner} value={phone} onChangeText={setPhone} placeholder="9876543210" placeholderTextColor={COLORS.muted} keyboardType="phone-pad" />
              </View>

              <Text style={styles.label}>Password (min 8 chars) *</Text>
              <View style={styles.inputRow}>
                <Ionicons name="lock-closed-outline" size={18} color={COLORS.muted} />
                <TextInput
                  style={styles.inputInner}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPass}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.muted}
                />
                <Pressable onPress={() => setShowPass((s) => !s)} hitSlop={8}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={COLORS.muted} />
                </Pressable>
              </View>

              <Text style={styles.label}>Fitness Goal</Text>
              <View style={styles.goalRow}>
                {GOALS.map((g) => {
                  const on = goal === g.key;
                  return (
                    <Pressable
                      key={g.key}
                      style={[styles.goalChip, on && styles.goalChipOn]}
                      onPress={() => { setGoal(g.key); setDailyCalories(g.kcal); }}
                    >
                      <Ionicons name={g.icon} size={15} color={on ? COLORS.brand : COLORS.muted} />
                      <Text style={[styles.goalText, on && styles.goalTextOn]}>{g.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>Daily Calorie Target (kcal)</Text>
              <View style={styles.inputRow}>
                <Ionicons name="nutrition-outline" size={18} color={COLORS.muted} />
                <TextInput style={styles.inputInner} value={dailyCalories} onChangeText={setDailyCalories} keyboardType="numeric" placeholder="2500" placeholderTextColor={COLORS.muted} />
              </View>

              {!!error && <Text style={styles.error}>{error}</Text>}

              <Pressable style={styles.btn} onPress={handleSendOtp} disabled={busy}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Send Verification OTP →</Text>}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.label}>6-Digit Email OTP</Text>
              <OtpInput value={otp} onChange={setOtp} />

              {!!error && <Text style={styles.error}>{error}</Text>}

              <Pressable style={styles.btn} onPress={handleVerifyAndCreate} disabled={busy}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Verify & Create Account</Text>}
              </Pressable>

              <View style={styles.otpActions}>
                <Pressable onPress={() => { setStep(1); setError(''); }}>
                  <Text style={styles.backLink}>← Edit Details</Text>
                </Pressable>
                <Pressable onPress={handleSendOtp} disabled={cooldown > 0 || busy}>
                  <Text style={[styles.resendLink, cooldown > 0 && { color: COLORS.muted }]}>
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          <View style={styles.divider} />
          <Pressable style={styles.linkBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.linkMuted}>Already have an account? <Text style={styles.linkText}>Sign in →</Text></Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flexGrow: 1, padding: 20, paddingBottom: 40 },
  header: { marginBottom: 16, marginTop: 6 },
  stepPill: {
    alignSelf: 'flex-start', backgroundColor: 'rgba(16,185,129,0.14)', borderColor: COLORS.brand,
    borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginBottom: 8,
  },
  stepText: { color: COLORS.brand, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  title: { fontSize: 26, fontWeight: '900', color: '#fff' },
  sub: { color: COLORS.muted, fontSize: 13, marginTop: 4 },
  card: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 20, padding: 18 },
  label: { color: COLORS.text, fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: COLORS.bg, borderColor: COLORS.border, borderWidth: 1,
    borderRadius: 12, paddingHorizontal: 12, height: 48,
  },
  inputInner: { flex: 1, color: COLORS.text, fontSize: 15 },
  goalRow: { flexDirection: 'row', gap: 8 },
  goalChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.bg,
    borderRadius: 10, paddingVertical: 10,
  },
  goalChipOn: { borderColor: COLORS.brand, backgroundColor: 'rgba(16,185,129,0.12)' },
  goalText: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  goalTextOn: { color: COLORS.brand },
  error: { color: COLORS.danger, fontSize: 13, marginTop: 12, fontWeight: '600' },
  btn: { backgroundColor: COLORS.brandDark, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 20 },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  otpActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  backLink: { color: COLORS.muted, fontSize: 13, fontWeight: '600' },
  resendLink: { color: COLORS.brand, fontSize: 13, fontWeight: '700' },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 18 },
  linkBtn: { alignItems: 'center' },
  linkMuted: { color: COLORS.muted, fontSize: 13 },
  linkText: { color: COLORS.brand, fontWeight: '700' },
});
