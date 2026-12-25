import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../lib/auth';
import { COLORS } from '../lib/theme';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await login(email, password);
    } catch (e) {
      setError(e.userMessage ?? 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <View style={styles.logoCircle}>
          <Ionicons name="bicycle" size={32} color={COLORS.brand} />
        </View>
        <Text style={styles.brand}>FLEET<Text style={{ color: COLORS.brand }}>CART</Text></Text>
        <Text style={styles.sub}>Delivery Partner · Fast &amp; Reliable</Text>
      </View>

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          placeholder="Partner Email"
          placeholderTextColor={COLORS.muted}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={COLORS.muted}
          secureTextEntry
        />
        {!!error && <Text style={styles.err}>{error}</Text>}
        <Pressable style={styles.btn} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnTxt}>Sign In</Text>}
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Register')}>
          <Text style={styles.link}>New partner? Register here →</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', padding: 24 },
  hero: { alignItems: 'center', marginBottom: 24 },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(249, 115, 22, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brand: { color: '#fff', fontSize: 32, fontWeight: '900', textAlign: 'center', letterSpacing: 1 },
  sub: { color: COLORS.muted, textAlign: 'center', marginTop: 4, fontSize: 13 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 18, gap: 12, borderWidth: 1, borderColor: COLORS.border },
  input: { backgroundColor: COLORS.bg, color: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: COLORS.border },
  err: { color: COLORS.danger, fontSize: 13 },
  btn: { backgroundColor: COLORS.brandDark, borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  btnTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
  link: { color: COLORS.brand, textAlign: 'center', marginTop: 6, fontWeight: '600', fontSize: 13 },
});
