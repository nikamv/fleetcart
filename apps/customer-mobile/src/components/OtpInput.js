import { useRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../lib/theme';

export default function OtpInput({ value, onChange }) {
  const inputRef = useRef(null);
  const digits = value.padEnd(6, ' ').slice(0, 6).split('');

  return (
    <Pressable onPress={() => inputRef.current?.focus()} style={styles.wrap}>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        textContentType="oneTimeCode"
        style={styles.hiddenInput}
        autoFocus
      />
      <View style={styles.row}>
        {digits.map((ch, idx) => {
          const filled = ch !== ' ';
          const active = value.length === idx || (value.length === 6 && idx === 5);
          return (
            <View key={idx} style={[styles.box, filled && styles.boxFilled, active && styles.boxActive]}>
              <Text style={styles.digit}>{filled ? ch : ''}</Text>
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', marginVertical: 10 },
  hiddenInput: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  box: {
    flex: 1,
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boxFilled: { borderColor: COLORS.brandDark, backgroundColor: 'rgba(16,185,129,0.08)' },
  boxActive: { borderColor: COLORS.brand },
  digit: { color: '#fff', fontSize: 22, fontWeight: '800' },
});
