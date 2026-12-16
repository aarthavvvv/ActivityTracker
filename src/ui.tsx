import React from 'react';
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import DateTimePicker from '@react-native-community/datetimepicker';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg';
import { C, G, grad, tint } from './theme';
import { dateStr, parseDate, Target } from './logic';

/** San Francisco: "System" is Apple's SF Pro on iOS. */
export const SF = 'System';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
export const Icon = ({ name, size = 20, color = C.text }: { name: string; size?: number; color?: string }) => (
  <MaterialCommunityIcons name={name as IconName} size={size} color={color} />
);

// ---------- layout ----------
export function Screen({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 150 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {/* solid strip behind the clock/battery so content never scrolls under it */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.bg }} />
    </View>
  );
}

export function TopRow({ title, sub, right, onTitlePress }: { title: string; sub?: React.ReactNode; right?: React.ReactNode; onTitlePress?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, marginTop: 6 }}>
      <Pressable onPress={onTitlePress} disabled={!onTitlePress} style={{ flexShrink: 1 }}>
        <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
        {sub ? <View style={{ marginTop: 2 }}>{typeof sub === 'string' ? <Text style={s.muted}>{sub}</Text> : sub}</View> : null}
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8 }}>{right}</View>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export const Divider = () => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.border }} />;
export const Gap = ({ h = 12 }: { h?: number }) => <View style={{ height: h }} />;

// ---------- numbers ----------
export function BigNum({ value, unit, size = 44, color = C.text }: { value: string; unit?: string; size?: number; color?: string }) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontFamily: SF, color, fontSize: size, fontWeight: '300', letterSpacing: -1, fontVariant: ['tabular-nums'] }}>
      {value}
      {unit ? <Text style={{ color: C.muted, fontSize: size * 0.36, fontWeight: '400', letterSpacing: 0 }}> {unit}</Text> : null}
    </Text>
  );
}

// ---------- controls ----------
export function RoundBtn({ icon, onPress, active, size = 46, gradient, color, disabled }: {
  icon: string; onPress: () => void; active?: boolean; size?: number; gradient?: readonly [string, string]; color?: string; disabled?: boolean;
}) {
  const inner = <Icon name={icon} size={size * 0.46} color={gradient || active ? C.onAccent : color ?? C.text} />;
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6}
      style={({ pressed }) => ({ opacity: disabled ? 0.35 : pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      {gradient ? (
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.round, { width: size, height: size, borderRadius: size / 2 }]}>
          {inner}
        </LinearGradient>
      ) : (
        <View style={[s.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: active ? C.text : C.card2, borderWidth: active ? 0 : 1, borderColor: C.border }]}>
          {inner}
        </View>
      )}
    </Pressable>
  );
}

type BtnKind = 'primary' | 'secondary' | 'danger';
export function Btn({ title, onPress, kind = 'secondary', icon, style, disabled }: {
  title?: string; onPress: () => void; kind?: BtnKind; icon?: string; style?: ViewStyle; disabled?: boolean;
}) {
  const fg = kind === 'primary' ? C.onAccent : kind === 'danger' ? C.red : C.text;
  const content = (
    <>
      {icon ? <Icon name={icon} size={19} color={fg} /> : null}
      {title ? <Text style={[s.btnText, { color: fg }]}>{title}</Text> : null}
    </>
  );
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [{ opacity: disabled ? 0.35 : pressed ? 0.75 : 1 }, style]}>
      {kind === 'primary' ? (
        <LinearGradient colors={G.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.btn}>{content}</LinearGradient>
      ) : (
        <View style={[s.btn, { backgroundColor: kind === 'danger' ? tint(C.red, 0.12) : C.card2, borderWidth: 1, borderColor: kind === 'danger' ? tint(C.red, 0.3) : C.border }]}>{content}</View>
      )}
    </Pressable>
  );
}

export function IconBtn({ icon, onPress, color = C.muted, size = 20 }: { icon: string; onPress: () => void; color?: string; size?: number }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={({ pressed }) => ({ padding: 6, opacity: pressed ? 0.5 : 1 })}>
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function Badge({ icon, color, size = 40 }: { icon: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: tint(color, 0.16) }}>
      <Icon name={icon} size={size * 0.5} color={color} />
    </View>
  );
}

export function GBar({ value, colors, height = 6 }: { value: number; colors: readonly [string, string]; height?: number }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: '#1A1A1E', overflow: 'hidden' }}>
      {pct > 0 ? (
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${pct * 100}%`, height, borderRadius: height }} />
      ) : null}
    </View>
  );
}

let ringId = 0;
export function Ring({ value, size = 96, stroke = 10, label, colors = G.accent }: { value: number; size?: number; stroke?: number; label?: string; colors?: readonly [string, string] }) {
  const id = React.useMemo(() => `rg${ringId++}`, []);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgGrad id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </SvgGrad>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#1A1A1E" strokeWidth={stroke} fill="none" />
        {pct > 0 ? (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={`url(#${id})`} strokeWidth={stroke} fill="none"
            strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ * (1 - pct)} strokeLinecap="round" />
        ) : null}
      </Svg>
      {label ? <Text style={{ color: C.text, fontWeight: '500', fontSize: size * 0.2 }}>{label}</Text> : null}
    </View>
  );
}

export function Chip({ label, active, onPress, color, icon }: { label?: string; active: boolean; onPress: () => void; color?: string; icon?: string }) {
  const c = color ?? C.accent;
  return (
    <Pressable onPress={onPress}>
      {active ? (
        <View style={[s.chip, { backgroundColor: color ? tint(c, 0.2) : C.text, borderColor: color ? tint(c, 0.7) : C.text }]}>
          {icon ? <Icon name={icon} size={16} color={color ? c : C.onAccent} /> : null}
          {label ? <Text style={[s.chipText, { color: color ? C.text : C.onAccent }]}>{label}</Text> : null}
        </View>
      ) : (
        <View style={s.chip}>
          {icon ? <Icon name={icon} size={16} color={color ?? C.muted} /> : null}
          {label ? <Text style={s.chipText}>{label}</Text> : null}
        </View>
      )}
    </Pressable>
  );
}

/** Activities first, then ACAD courses in their own row so a course is never mistaken for an activity. */
export function TargetChips({ list, value, onChange }: { list: Target[]; value: string | null; onChange: (id: string) => void }) {
  const acts = list.filter((t) => t.kind === 'activity');
  const courses = list.filter((t) => t.kind === 'course');
  const clash = new Set(acts.map((a) => a.name.toUpperCase()));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {acts.map((t) => (
          <Chip key={t.id} label={t.name} icon={t.icon} color={t.color} active={value === t.id} onPress={() => onChange(t.id)} />
        ))}
      </View>
      {courses.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Icon name="school-outline" size={18} color={C.muted} />
          {courses.map((t) => (
            <Chip key={t.id} label={clash.has(t.name.toUpperCase()) ? `${t.name} · ACAD` : t.name} icon={t.icon} color={t.color}
              active={value === t.id} onPress={() => onChange(t.id)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ---------- forms ----------
export function Field({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      {children}
    </View>
  );
}

export function Input(props: TextInputProps) {
  return <TextInput placeholderTextColor={C.faint} keyboardAppearance="dark" {...props} style={[s.input, props.style]} />;
}

const minToDate = (m: number) => {
  const d = new Date();
  d.setHours(Math.floor((m % 1440) / 60), m % 60, 0, 0);
  return d;
};

export function TimeField({ value, onChange }: { value: number; onChange: (m: number) => void }) {
  return (
    <View style={s.pickerBox}>
      <DateTimePicker value={minToDate(value)} mode="time" display="compact" themeVariant="dark" accentColor={C.accent}
        onChange={(_, d) => d && onChange(d.getHours() * 60 + d.getMinutes())} />
    </View>
  );
}

export function TimeRange({ start, end, onStart, onEnd }: { start: number; end: number; onStart: (m: number) => void; onEnd: (m: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}>
      <View style={{ flex: 1 }}><TimeField value={start} onChange={onStart} /></View>
      <Icon name="arrow-right" color={C.muted} />
      <View style={{ flex: 1 }}><TimeField value={end} onChange={onEnd} /></View>
    </View>
  );
}

export function DateField({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  return (
    <View style={[s.pickerBox, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
      <Icon name="calendar-month-outline" color={C.muted} />
      <DateTimePicker value={parseDate(value)} mode="date" display="compact" themeVariant="dark" accentColor={C.accent}
        onChange={(_, d) => d && onChange(dateStr(d))} />
    </View>
  );
}

// ---------- sheet ----------
export function Sheet({ visible, title, onClose, children, footer }: {
  visible: boolean; title?: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={s.sheetHeader}>
          <Text style={s.sheetTitle}>{title ?? ''}</Text>
          <RoundBtn icon="close" onPress={onClose} size={38} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {children}
          {footer ? <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>{footer}</View> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

export function ErrorText({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <View style={s.errorBox}>
      <Icon name="alert-circle-outline" size={18} color={C.red} />
      <Text style={{ color: C.red, flex: 1 }}>{text}</Text>
    </View>
  );
}

export function Empty({ icon = 'minus' }: { icon?: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 18 }}>
      <Icon name={icon} size={26} color={C.faint} />
    </View>
  );
}

export const s = StyleSheet.create({
  title: { color: C.text, fontSize: 34, fontWeight: '500', letterSpacing: -1 },
  card: { backgroundColor: C.card, borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, borderColor: '#26262B', padding: 18, marginBottom: 12 },
  muted: { color: C.muted, fontSize: 13 },
  text: { color: C.text, fontSize: 15 },
  strong: { color: C.text, fontSize: 15, fontWeight: '600' },
  name: { color: C.text, fontSize: 13, fontWeight: '600', letterSpacing: 0.6 },
  round: { alignItems: 'center', justifyContent: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 18 },
  btnText: { fontWeight: '600', fontSize: 15 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: C.border, backgroundColor: C.card2, overflow: 'hidden' },
  chipText: { color: C.muted, fontWeight: '600', fontSize: 13 },
  label: { color: C.muted, fontSize: 12, fontWeight: '600', marginBottom: 7, marginLeft: 4 },
  input: { backgroundColor: C.card2, borderRadius: 18, borderWidth: 1, borderColor: C.border, color: C.text, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16 },
  pickerBox: { backgroundColor: C.card2, borderRadius: 18, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'flex-start' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 4 },
  sheetTitle: { color: C.text, fontSize: 24, fontWeight: '500', letterSpacing: -0.5 },
  errorBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: tint(C.red, 0.1), borderRadius: 16, padding: 12, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
});
