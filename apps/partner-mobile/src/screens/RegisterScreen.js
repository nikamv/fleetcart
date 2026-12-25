import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../lib/auth';
import { COLORS } from '../lib/theme';

const VEHICLE_TYPES = ['Bike', 'Scooter', 'EV', 'Cycle'];

export default function RegisterScreen() {
  const { register } = useAuth();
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

  const submit = async () => {
    setError('');
    if (!form.fullName.trim() || !form.email.trim() || !form.phone.trim() || form.password.length < 8 || !form.vehicleNumber.trim()) {
      return setError('Please fill all required (*) fields (password min 8 chars).');
    }
    if (!acceptedTerms) {
      return setError('Please read and accept the Delivery Partner Terms & Conditions.');
    }
    setBusy(true);
    try {
      await register({ ...form, acceptedTerms: true });
    } catch (e) {
      setError(e.userMessage ?? 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Join FleetCart Delivery</Text>
      <Text style={styles.sub}>After signing up, the Super Admin approves your account before you can go online.</Text>

      <View style={styles.card}>
        <Text style={styles.lbl}>Full Name *</Text>
        <TextInput style={styles.input} placeholder="e.g. Rahul Patil" placeholderTextColor={COLORS.muted} value={form.fullName} onChangeText={(v) => setForm({ ...form, fullName: v })} />

        <Text style={styles.lbl}>Email *</Text>
        <TextInput style={styles.input} placeholder="partner@example.com" placeholderTextColor={COLORS.muted} autoCapitalize="none" keyboardType="email-address" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} />

        <Text style={styles.lbl}>Phone Number *</Text>
        <TextInput style={styles.input} placeholder="9876543210" placeholderTextColor={COLORS.muted} keyboardType="phone-pad" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} />

        <Text style={styles.lbl}>Password (min 8 chars) *</Text>
        <TextInput style={styles.input} placeholder="••••••••" placeholderTextColor={COLORS.muted} secureTextEntry value={form.password} onChangeText={(v) => setForm({ ...form, password: v })} />

        <Text style={styles.lbl}>Vehicle Type *</Text>
        <View style={styles.chipRow}>
          {VEHICLE_TYPES.map((vt) => {
            const on = form.vehicleType === vt;
            return (
              <Pressable key={vt} onPress={() => setForm({ ...form, vehicleType: vt })} style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipTxt, on && styles.chipTxtOn]}>{vt}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.lbl}>Vehicle Number *</Text>
        <TextInput style={styles.input} placeholder="e.g. MH12AB1234" placeholderTextColor={COLORS.muted} autoCapitalize="characters" value={form.vehicleNumber} onChangeText={(v) => setForm({ ...form, vehicleNumber: v })} />

        <Text style={styles.lbl}>Driving License / ID Number (optional)</Text>
        <TextInput style={styles.input} placeholder="e.g. MH12 20220012345" placeholderTextColor={COLORS.muted} autoCapitalize="characters" value={form.licenseNumber} onChangeText={(v) => setForm({ ...form, licenseNumber: v })} />

        <View style={styles.termsRow}>
          <Pressable onPress={() => setAcceptedTerms((v) => !v)} style={styles.checkWrap} hitSlop={8}>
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

        {!!error && <Text style={styles.err}>{error}</Text>}
        <Pressable style={styles.btn} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnTxt}>Submit &amp; Create Partner Account</Text>}
        </Pressable>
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
              <Pressable style={styles.modalAccept} onPress={() => { setAcceptedTerms(true); setTermsOpen(false); }}>
                <Text style={styles.btnTxt}>Accept T&amp;C</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, gap: 12, paddingBottom: 40 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 13 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: COLORS.border },
  lbl: { color: COLORS.muted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  input: { backgroundColor: COLORS.bg, color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1, borderColor: COLORS.border },
  chipRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.bg, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { borderColor: COLORS.brand, backgroundColor: 'rgba(16,185,129,0.16)' },
  chipTxt: { color: COLORS.muted, fontSize: 13, fontWeight: '600' },
  chipTxtOn: { color: COLORS.brand, fontWeight: '700' },
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  checkWrap: { paddingVertical: 2 },
  termsTxt: { flex: 1, color: COLORS.text, fontSize: 13 },
  termsLink: { color: COLORS.brand, fontWeight: '700', textDecorationLine: 'underline' },
  err: { color: COLORS.danger, fontSize: 13 },
  btn: { backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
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
