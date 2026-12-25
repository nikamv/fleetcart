import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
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

const VEHICLE_TYPES = ['Bike', 'Scooter', 'EV', 'Cycle'];
const STEPS = [
  { id: 1, title: 'Account Details' },
  { id: 2, title: 'Vehicle & License' },
  { id: 3, title: 'Review & Terms' },
];

export default function RegisterScreen() {
  const { register } = useAuth();
  const [step, setStep] = useState(1);
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    vehicleType: 'Bike',
    vehicleNumber: '',
    licenseNumber: '',
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const updateField = (key, value) => {
    setError('');
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleNext = () => {
    setError('');
    if (step === 1) {
      if (form.fullName.trim().length < 2) {
        return setError('Enter your full name (at least 2 characters).');
      }
      if (!form.email.trim().includes('@')) {
        return setError('Enter a valid email address.');
      }
      if (form.phone.trim().length < 7) {
        return setError('Enter a valid phone number (at least 7 digits).');
      }
      if (form.password.length < 8) {
        return setError('Password must be at least 8 characters.');
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (form.vehicleNumber.trim().length < 4) {
        return setError('Enter a valid vehicle number (at least 4 characters).');
      }
      setStep(3);
    }
  };

  const submit = async () => {
    setError('');
    if (!acceptedTerms) {
      return setError('Please read and accept the Delivery Partner Terms & Conditions.');
    }
    setBusy(true);
    try {
      await register({
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        vehicleNumber: form.vehicleNumber.trim().toUpperCase(),
        licenseNumber: form.licenseNumber.trim() ? form.licenseNumber.trim().toUpperCase() : undefined,
        acceptedTerms: true,
      });
    } catch (e) {
      setError(e.userMessage ?? 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.stepPill}>
          <Text style={styles.stepPillTxt}>STEP {step} OF {STEPS.length}</Text>
        </View>
        <Text style={styles.title}>{STEPS[step - 1].title}</Text>
        <Text style={styles.sub}>After signing up, the Super Admin approves your account before you can go online.</Text>

        {/* Progress Bar */}
        <View style={styles.progressRow}>
          {STEPS.map((s) => (
            <View key={s.id} style={[styles.progressSeg, step >= s.id && styles.progressSegOn]} />
          ))}
        </View>

        <View style={styles.card}>
          {step === 1 && (
            <>
              <Text style={styles.lbl}>Full Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Rahul Patil"
                placeholderTextColor={COLORS.muted}
                value={form.fullName}
                onChangeText={(v) => updateField('fullName', v)}
              />

              <Text style={styles.lbl}>Email *</Text>
              <TextInput
                style={styles.input}
                placeholder="partner@example.com"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={form.email}
                onChangeText={(v) => updateField('email', v)}
              />

              <Text style={styles.lbl}>Phone Number *</Text>
              <TextInput
                style={styles.input}
                placeholder="9876543210"
                placeholderTextColor={COLORS.muted}
                keyboardType="phone-pad"
                value={form.phone}
                onChangeText={(v) => updateField('phone', v)}
              />

              <Text style={styles.lbl}>Password (min 8 chars) *</Text>
              <View style={styles.passWrap}>
                <TextInput
                  style={styles.passInput}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.muted}
                  secureTextEntry={!showPass}
                  value={form.password}
                  onChangeText={(v) => updateField('password', v)}
                />
                <Pressable onPress={() => setShowPass((v) => !v)} hitSlop={8}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.muted} />
                </Pressable>
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.lbl}>Vehicle Type *</Text>
              <View style={styles.chipRow}>
                {VEHICLE_TYPES.map((vt) => {
                  const on = form.vehicleType === vt;
                  return (
                    <Pressable key={vt} onPress={() => updateField('vehicleType', vt)} style={[styles.chip, on && styles.chipOn]}>
                      <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{vt}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.lbl}>Vehicle Number *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. MH12AB1234"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="characters"
                value={form.vehicleNumber}
                onChangeText={(v) => updateField('vehicleNumber', v)}
              />

              <Text style={styles.lbl}>Driving License / ID Number (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. MH12 20220012345"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="characters"
                value={form.licenseNumber}
                onChangeText={(v) => updateField('licenseNumber', v)}
              />
            </>
          )}

          {step === 3 && (
            <>
              <View style={styles.summaryBox}>
                <Text style={styles.summaryHeading}>Partner Summary</Text>
                <SummaryRow label="Name" value={form.fullName} />
                <SummaryRow label="Email" value={form.email} />
                <SummaryRow label="Phone" value={form.phone} />
                <SummaryRow label="Vehicle" value={`${form.vehicleType} · ${form.vehicleNumber.toUpperCase()}`} />
                <SummaryRow label="License / ID" value={form.licenseNumber.trim() ? form.licenseNumber.toUpperCase() : 'Not provided'} />
              </View>

              <View style={styles.termsRow}>
                <Pressable onPress={() => { setError(''); setAcceptedTerms((v) => !v); }} style={styles.checkWrap} hitSlop={8}>
                  <Ionicons
                    name={acceptedTerms ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={acceptedTerms ? COLORS.brand : COLORS.muted}
                  />
                </Pressable>
                <Text style={styles.termsTxt}>
                  I agree to the{' '}
                  <Text style={styles.termsLink} onPress={() => setTermsOpen(true)}>
                    Delivery Partner Terms &amp; Conditions
                  </Text>
                </Text>
              </View>
            </>
          )}

          {!!error && <Text style={styles.err}>{error}</Text>}

          <View style={styles.navRow}>
            {step > 1 && (
              <Pressable style={styles.backBtn} onPress={() => { setError(''); setStep((s) => s - 1); }} disabled={busy}>
                <Text style={styles.backBtnTxt}>Back</Text>
              </Pressable>
            )}
            {step < STEPS.length ? (
              <Pressable style={styles.nextBtn} onPress={handleNext}>
                <Text style={styles.btnTxt}>Continue →</Text>
              </Pressable>
            ) : (
              <Pressable style={styles.nextBtn} onPress={submit} disabled={busy}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnTxt}>Create Partner Account</Text>}
              </Pressable>
            )}
          </View>
        </View>

        <Modal visible={termsOpen} animationType="slide" transparent onRequestClose={() => setTermsOpen(false)}>
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Delivery Partner Terms &amp; Conditions</Text>
              <ScrollView style={styles.modalScroll}>
                <Text style={styles.termItem}>1. Independent Partner: You operate as an independent delivery partner and must hold a valid license &amp; vehicle registration where required by law.</Text>
                <Text style={styles.termItem}>2. Verification &amp; Approval: Your account remains inactive until verified and approved by the FleetCart Super Admin.</Text>
                <Text style={styles.termItem}>3. Order Handling &amp; OTP: Always verify the 4-digit customer Delivery OTP before marking an order DELIVERED.</Text>
                <Text style={styles.termItem}>4. Cash on Delivery (COD): Any COD cash collected must be settled with the branch/platform as per payout rules.</Text>
                <Text style={styles.termItem}>5. Safety &amp; Conduct: Follow traffic laws, wear safety gear, and maintain professional conduct with customers and branches.</Text>
              </ScrollView>
              <View style={styles.modalBtns}>
                <Pressable style={styles.modalClose} onPress={() => setTermsOpen(false)}>
                  <Text style={styles.modalCloseTxt}>Close</Text>
                </Pressable>
                <Pressable style={styles.modalAccept} onPress={() => { setAcceptedTerms(true); setError(''); setTermsOpen(false); }}>
                  <Text style={styles.btnTxt}>Accept T&amp;C</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SummaryRow({ label, value }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLbl}>{label}</Text>
      <Text style={styles.summaryVal}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, gap: 10, paddingBottom: 40 },
  stepPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(249, 115, 22, 0.14)',
    borderColor: 'rgba(249, 115, 22, 0.35)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stepPillTxt: { color: COLORS.brand, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 13 },
  progressRow: { flexDirection: 'row', gap: 6, marginVertical: 4 },
  progressSeg: { flex: 1, height: 4, borderRadius: 4, backgroundColor: COLORS.border },
  progressSegOn: { backgroundColor: COLORS.brand },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: COLORS.border },
  lbl: { color: COLORS.muted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  input: { backgroundColor: COLORS.bg, color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1, borderColor: COLORS.border },
  passWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.bg, borderRadius: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: COLORS.border },
  passInput: { flex: 1, color: '#fff', paddingVertical: 11 },
  chipRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.bg, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { borderColor: COLORS.brand, backgroundColor: 'rgba(249, 115, 22, 0.16)' },
  chipTxt: { color: COLORS.muted, fontSize: 13, fontWeight: '600' },
  chipTxtOn: { color: COLORS.brand, fontWeight: '700' },
  summaryBox: { backgroundColor: COLORS.bg, borderRadius: 12, padding: 12, gap: 8, borderWidth: 1, borderColor: COLORS.border },
  summaryHeading: { color: '#fff', fontSize: 14, fontWeight: '800', marginBottom: 2 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  summaryLbl: { color: COLORS.muted, fontSize: 12 },
  summaryVal: { color: COLORS.text, fontSize: 12, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  checkWrap: { paddingVertical: 2 },
  termsTxt: { flex: 1, color: COLORS.text, fontSize: 13 },
  termsLink: { color: COLORS.brand, fontWeight: '700', textDecorationLine: 'underline' },
  err: { color: COLORS.danger, fontSize: 13 },
  navRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  backBtn: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  backBtnTxt: { color: COLORS.muted, fontWeight: '700', fontSize: 15 },
  nextBtn: { flex: 2, backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  btnTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: COLORS.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '75%', borderTopWidth: 1, borderColor: COLORS.border, gap: 12 },
  modalTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  modalScroll: { maxHeight: 320 },
  termItem: { color: COLORS.text, fontSize: 13, lineHeight: 20, marginBottom: 10 },
  modalBtns: { flexDirection: 'row', gap: 10 },
  modalClose: { flex: 1, borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  modalCloseTxt: { color: COLORS.muted, fontWeight: '700' },
  modalAccept: { flex: 2, backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
});
