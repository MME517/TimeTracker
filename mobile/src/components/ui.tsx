import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator, Animated, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View, type DimensionValue, type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/PrefsContext';
import type { Status } from '../types';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Screen({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>{children}</SafeAreaView>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 16 }, style]}>
      {children}
    </View>
  );
}

type Variant = 'primary' | 'danger' | 'ghost';
export function Button({ title, onPress, variant = 'primary', loading = false, disabled = false }: {
  title: string; onPress: () => void; variant?: Variant; loading?: boolean; disabled?: boolean;
}) {
  const { colors } = useTheme();
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : 'transparent';
  const fg = variant === 'ghost' ? colors.text : '#FFFFFF';
  const off = disabled || loading;
  return (
    <Pressable onPress={onPress} disabled={off}
      style={({ pressed }) => [styles.btn, {
        backgroundColor: bg, borderColor: variant === 'ghost' ? colors.border : bg,
        opacity: off ? 0.5 : pressed ? 0.85 : 1,
      }]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[styles.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function TextField({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        {...props}
        style={[{
          height: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 15,
          color: colors.text, backgroundColor: colors.card, borderColor: error ? colors.danger : colors.border,
        }, props.style]}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: 12 }}>{error}</Text> : null}
    </View>
  );
}

export function Skeleton({ height = 16, width = '100%', radius = 8 }: { height?: number; width?: DimensionValue; radius?: number }) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={{ height, width, borderRadius: radius, backgroundColor: colors.skeleton, opacity }} />;
}

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'neutral';
export function Badge({ text, tone = 'neutral' }: { text: string; tone?: Tone }) {
  const { colors: c } = useTheme();
  const map: Record<Tone, [string, string]> = {
    success: [c.successSoft, c.success], warning: [c.warningSoft, c.warning], danger: [c.dangerSoft, c.danger],
    info: [c.infoSoft, c.info], primary: [c.primarySoft, c.primary], neutral: [c.skeleton, c.muted],
  };
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

const STATUS_TONE: Record<Status | 'running', Tone> = { pending: 'warning', approved: 'success', corrected: 'info', running: 'primary' };
export function StatusBadge({ status }: { status: Status | 'running' }) {
  const label = status === 'running' ? 'In progress' : status[0].toUpperCase() + status.slice(1);
  return <Badge text={label} tone={STATUS_TONE[status]} />;
}

export function EmptyState({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
      <Ionicons name={icon} size={40} color={colors.muted} />
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{title}</Text>
      <Text style={{ color: colors.muted, fontSize: 14, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 12 }}>
      <Ionicons name="cloud-offline-outline" size={40} color={colors.danger} />
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>Something went wrong</Text>
      <Text style={{ color: colors.muted, fontSize: 14, textAlign: 'center' }}>{message}</Text>
      <View style={{ width: 160 }}><Button title="Try again" onPress={onRetry} /></View>
    </View>
  );
}

export function SegmentedControl<K extends string>({ options, value, onChange }: {
  options: { key: K; label: string }[]; value: K; onChange: (k: K) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.skeleton, borderRadius: 12, padding: 3 }}>
      {options.map((o) => (
        <Pressable key={o.key} onPress={() => onChange(o.key)}
          style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', backgroundColor: o.key === value ? colors.card : 'transparent' }}>
          <Text style={{ fontWeight: '600', color: o.key === value ? colors.text : colors.muted }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Avatar({ uri, name, size = 80 }: { uri?: string | null; name: string; size?: number }) {
  const { colors } = useTheme();
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.skeleton }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.primary, fontSize: size / 2.6, fontWeight: '700' }}>{initials}</Text>
    </View>
  );
}

/** Shared frame for Login / Register / Forgot password */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginBottom: 8, gap: 6 }}>
            <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800' }}>T</Text>
            </View>
            <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>{title}</Text>
            <Text style={{ color: colors.muted, fontSize: 14, textAlign: 'center' }}>{subtitle}</Text>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  btn: { height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, paddingHorizontal: 16 },
  btnText: { fontSize: 16, fontWeight: '700' },
});