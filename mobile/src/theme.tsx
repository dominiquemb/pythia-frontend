import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export const color = {
  bg: '#100e1a', surface: '#191625', raised: '#231e34', line: '#373047',
  text: '#faf5ee', muted: '#bcb1c8', violet: '#c7b1ff', ink: '#211335',
  gold: '#e9c78e', red: '#ffb5bd',
};

export const shared = StyleSheet.create({
  title: { color: color.text, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif', fontSize: 41, lineHeight: 47, letterSpacing: -1.3 },
  heading: { color: color.text, fontSize: 19, fontWeight: '700' },
  body: { color: color.text, fontSize: 16, lineHeight: 24 },
  muted: { color: color.muted, fontSize: 15, lineHeight: 21 },
  detail: { color: color.muted, fontSize: 13, lineHeight: 18 },
  label: { color: color.violet, fontSize: 12, fontWeight: '700', letterSpacing: 0.9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  panel: { padding: 16, borderRadius: 19, gap: 12, backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
  stack: { gap: 12 },
  error: { borderWidth: 1, borderColor: '#774655', backgroundColor: '#331e2b', borderRadius: 12, padding: 12 },
});

export function Button({ label, onPress, kind = 'primary', busy, disabled, selected }: {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  busy?: boolean; disabled?: boolean; selected?: boolean;
}) {
  const primary = kind === 'primary' || selected;
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'tab'}
      accessibilityState={{ disabled: disabled || busy, selected, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, primary && styles.primary, kind === 'ghost' && styles.ghost,
        (pressed || disabled) && { opacity: pressed ? 0.75 : 0.48 }]}
    >
      {busy && <ActivityIndicator size="small" color={primary ? color.ink : color.violet} />}
      <Text style={{ color: primary ? color.ink : kind === 'danger' ? color.red : color.violet, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return <View style={{ gap: 6 }}>
    <Text accessibilityElementsHidden importantForAccessibility="no" style={[shared.detail, { color: color.text }]}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor={color.muted} selectionColor={color.violet} {...props} style={[styles.input, style]} />
  </View>;
}

export function ErrorNotice({ children }: { children?: ReactNode }) {
  return children ? <View accessibilityRole="alert" style={shared.error}>
    <Text style={[shared.muted, { color: color.red }]}>{children}</Text>
  </View> : null;
}

const styles = StyleSheet.create({
  button: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 9, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    borderRadius: 13, backgroundColor: color.raised, borderWidth: 1, borderColor: color.line },
  primary: { backgroundColor: color.violet, borderColor: color.violet },
  ghost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  input: { paddingHorizontal: 13, paddingVertical: 11, minHeight: 46, backgroundColor: color.bg, borderRadius: 11,
    borderWidth: 1, borderColor: color.line, color: color.text, fontSize: 16 },
});
