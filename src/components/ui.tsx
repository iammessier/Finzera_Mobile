import React from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useColorScheme,
  ViewStyle,
  TextStyle,
  TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space, radius, type, hit } from '../theme';

export function Screen({
  children,
  scroll,
  padded = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
}) {
  const body = padded ? <View style={styles.pad}>{children}</View> : children;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {body}
          </ScrollView>
        ) : (
          body
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Hero({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.hero, style]}>{children}</Text>;
}
export function Title({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}
export function Title2({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.title2, style]}>{children}</Text>;
}
export function Body({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}
export function BodyEm({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.bodyEm, style]}>{children}</Text>;
}
export function Caption({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.caption, style]}>{children}</Text>;
}
export function Micro({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  return <Text style={[styles.micro, style]}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
}) {
  const bg =
    variant === 'primary'
      ? colors.mint
      : variant === 'danger'
        ? colors.coral
        : variant === 'secondary'
          ? colors.surface2
          : 'transparent';
  const fg =
    variant === 'primary' ? colors.bg : variant === 'danger' ? colors.white : colors.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, opacity: disabled || loading ? 0.5 : pressed ? 0.88 : 1 },
        variant === 'ghost' && styles.btnGhost,
        variant === 'secondary' && { borderWidth: 1, borderColor: colors.borderStrong },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.btnLabel, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Input({
  label,
  error,
  style,
  ...props
}: TextInputProps & { label?: string; error?: string }) {
  const scheme = useColorScheme();
  const isDark = scheme !== 'light';
  const textColor = isDark ? '#F4F7FA' : '#0B1220';
  const placeholder = isDark ? '#6B7785' : '#7A8694';

  return (
    <View style={styles.inputWrap}>
      {label ? <Caption style={styles.inputLabel}>{label}</Caption> : null}
      <TextInput
        placeholderTextColor={placeholder}
        style={[styles.input, error ? styles.inputError : null, style, { color: textColor }]}
        {...props}
      />
      {error ? <Caption style={{ color: colors.danger }}>{error}</Caption> : null}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Chip({
  label,
  active,
  onPress,
  tone = 'neutral',
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  tone?: 'neutral' | 'mint' | 'coral';
}) {
  const activeBg =
    tone === 'mint' ? colors.mintDim : tone === 'coral' ? colors.coralDim : colors.surface2;
  const activeFg =
    tone === 'mint' ? colors.mint : tone === 'coral' ? colors.coral : colors.text;
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        active && { backgroundColor: activeBg, borderColor: 'transparent' },
      ]}
    >
      <Caption style={{ color: active ? activeFg : colors.textSecondary }}>{label}</Caption>
    </Pressable>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function EmptyState({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.empty}>
      <Title2 style={{ textAlign: 'center' }}>{title}</Title2>
      {subtitle ? (
        <Body style={{ textAlign: 'center', color: colors.textSecondary, marginTop: space.sm }}>
          {subtitle}
        </Body>
      ) : null}
    </View>
  );
}

export function LoadingBlock() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={colors.mint} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { paddingHorizontal: space.xl, paddingBottom: space.xl },
  scrollContent: { flexGrow: 1, paddingBottom: space.xxxl },
  hero: { ...type.hero, color: colors.text },
  title: { ...type.title, color: colors.text },
  title2: { ...type.title2, color: colors.text },
  body: { ...type.body, color: colors.text },
  bodyEm: { ...type.bodyEm, color: colors.text },
  caption: { ...type.caption, color: colors.textSecondary },
  micro: { ...type.micro, color: colors.textMuted, textTransform: 'uppercase' },
  btn: {
    minHeight: hit,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  btnGhost: { borderWidth: 1, borderColor: colors.borderStrong },
  btnLabel: { ...type.bodyEm },
  inputWrap: { gap: space.sm, marginBottom: space.lg },
  inputLabel: { color: colors.textSecondary },
  input: {
    minHeight: hit,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontSize: 17,
  },
  inputError: { borderColor: colors.coral },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgElevated,
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: space.lg },
  empty: { paddingVertical: space.xxxl, alignItems: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxxl },
});
