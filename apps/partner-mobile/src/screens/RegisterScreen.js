import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { COLORS } from '../lib/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', phone: '', vehicleType: 'Bike', vehicleNumber: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await register(form);
    } catch (e) {
      setError(e.userMessage ?? 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Join FleetCart Delivery</Text>
      <Text style={styles.sub}>After signing up, the Owner approves your account before you can go online.</Text>

      <View style={styles.card}>
        <TextInput style={styles.input} placeholder="Full Name *" placeholderTextColor={COLORS.muted} value={form.fullName} onChangeText={(v) => setForm({ ...form, fullName: v })} />
        <TextInput style={styles.input} placeholder="Email *" placeholderTextColor={COLORS.muted} autoCapitalize="none" keyboardType="email-address" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} />
        <TextInput style={styles.input} placeholder="Password (min 8 chars) *" placeholderTextColor={COLORS.muted} secureTextEntry value={form.password} onChangeText={(v) => setForm({ ...form, password: v })} />
        <TextInput style={styles.input} placeholder="Phone Number" placeholderTextColor={COLORS.muted} keyboardType="phone-pad" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} />
        <TextInput style={styles.input} placeholder="Vehicle Type (Bike / Scooter)" placeholderTextColor={COLORS.muted} value={form.vehicleType} onChangeText={(v) => setForm({ ...form, vehicleType: v })} />
        <TextInput style={styles.input} placeholder="Vehicle Number (e.g. MH12AB1234)" placeholderTextColor={COLORS.muted} autoCapitalize="characters" value={form.vehicleNumber} onChangeText={(v) => setForm({ ...form, vehicleNumber: v })} />

        {!!error && <Text style={styles.err}>{error}</Text>}
        <Pressable style={styles.btn} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnTxt}>Create Partner Account</Text>}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, gap: 12 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 13 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: COLORS.border },
  input: { backgroundColor: COLORS.bg, color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: COLORS.border },
  err: { color: COLORS.danger, fontSize: 13 },
  btn: { backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  btnTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
