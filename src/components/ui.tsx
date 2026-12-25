import { Ionicons } from '@expo/vector-icons';
import React, { ReactNode, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Press, Reveal, useProgress, useReducedMotion } from '@/motion';
import { colors, fonts, motion, radius, shadows, space, type, WIDE } from '@/theme';
import { useAnimatedNumber } from './useAnimatedNumber';

export type IconName = keyof typeof Ionicons.glyphMap;

/** True on tablets in landscape and desktop, where the rail and two-column layouts apply. */
export const useWide = () => useWindowDimensions().width >= WIDE;

// ---------------------------------------------------------------- Layout

/** Page shell. `title` renders the standard screen header; pass `header` to replace it. */
export function Screen({
  children,
  title,
  subtitle,
  right,
  header,
  scroll = true,
  contentStyle,
  scrollProps,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  header?: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  scrollProps?: ScrollViewProps;
}) {
  const wide = useWide();
  const inner = (
    <View style={[styles.inner, wide && styles.innerWide, !scroll && { flex: 1 }, contentStyle]}>
      {header ??
        (title ? (
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={type.title} accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? <Text style={[type.small, { marginTop: 2 }]}>{subtitle}</Text> : null}
            </View>
            {right}
          </View>
        ) : null)}
      {children}
    </View>
  );
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          {...scrollProps}
        >
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

/** Two columns on wide screens, one stacked column on phones. */
export function Columns({ left, right, ratio = 1 }: { left: ReactNode; right: ReactNode; ratio?: number }) {
  const wide = useWide();
  if (!wide)
    return (
      <>
        {left}
        {right}
      </>
    );
  return (
    <View style={{ flexDirection: 'row', gap: space[8], alignItems: 'flex-start' }}>
      <View style={{ flex: ratio, minWidth: 0 }}>{left}</View>
      <View style={{ flex: 1, minWidth: 0 }}>{right}</View>
    </View>
  );
}

export function SectionTitle({
  title,
  action,
  onAction,
  style,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionRow, style]}>
      <Text style={[type.heading, { flexShrink: 1 }]} accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <Press onPress={onAction} hitSlop={12} style={styles.sectionAction} accessibilityLabel={`${action}, ${title}`}>
          <Text style={type.smallStrong}>{action}</Text>
          <Ionicons name="chevron-forward" size={15} color={colors.ink} />
        </Press>
      ) : null}
    </View>
  );
}

/** Flat white plate on steel. Pass onPress to make the whole thing tappable. */
export function Card({
  children,
  style,
  tone = 'plain',
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'plain' | 'sunk' | 'haldi' | 'ink' | 'danger';
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const s = [styles.card, { backgroundColor: cardTones[tone] }, style];
  return onPress ? (
    <Press onPress={onPress} style={s} scaleTo={0.985} accessibilityLabel={accessibilityLabel}>
      {children}
    </Press>
  ) : (
    <View style={s}>{children}</View>
  );
}
const cardTones = {
  plain: colors.surface,
  sunk: colors.sunk,
  haldi: colors.haldi,
  ink: colors.ink,
  danger: colors.dangerSoft,
};

/** Hairline for separating rows inside a Card. */
export const Divider = ({ inset = 0 }: { inset?: number }) => (
  <View style={{ height: 1, backgroundColor: colors.line, marginLeft: inset }} />
);

/** Standard list row: leading slot, title and subtitle, trailing slot. 56px minimum height. */
export function Row({
  leading,
  title,
  subtitle,
  trailing,
  onPress,
  accessibilityLabel,
  style,
}: {
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const body = (
    <>
      {leading}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={type.subheading} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? <Text style={[type.small, { marginTop: 1 }]}>{subtitle}</Text> : null}
      </View>
      {trailing}
    </>
  );
  return onPress ? (
    <Press onPress={onPress} style={[styles.row, style]} scaleTo={0.985} accessibilityLabel={accessibilityLabel ?? title}>
      {body}
    </Press>
  ) : (
    <View style={[styles.row, style]}>{body}</View>
  );
}

// ---------------------------------------------------------------- Actions

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  /** primary: haldi, one per view. secondary: ink. quiet: steel. danger: destructive only. */
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  size?: 'sm' | 'md';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [bg, fg] = {
    primary: [colors.haldi, colors.ink],
    secondary: [colors.ink, colors.onInk],
    quiet: [colors.sunk, colors.ink],
    danger: [colors.danger, colors.onInk],
  }[variant];
  const sm = size === 'sm';
  return (
    <Press
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[styles.btn, { backgroundColor: bg, height: sm ? 44 : 54, paddingHorizontal: sm ? 16 : 24 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={sm ? 17 : 20} color={fg} /> : null}
          <Text style={{ fontFamily: fonts.bold, fontSize: sm ? 14.5 : 17, color: fg }} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Press>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  tone = 'quiet',
  size = 44,
  disabled,
  style,
}: {
  icon: IconName;
  /** Read by screen readers; always describe the action. */
  label: string;
  onPress?: () => void;
  tone?: 'quiet' | 'haldi' | 'ink' | 'bare';
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [bg, fg] = {
    quiet: [colors.sunk, colors.ink],
    haldi: [colors.haldi, colors.ink],
    ink: [colors.ink, colors.onInk],
    bare: ['transparent', colors.inkMuted],
  }[tone];
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      hitSlop={Math.max(0, (44 - size) / 2)}
      scaleTo={0.9}
      accessibilityLabel={label}
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg }, styles.center, style]}
    >
      <Ionicons name={icon} size={Math.round(size * 0.5)} color={fg} />
    </Press>
  );
}

export function Chip({
  label,
  active,
  onPress,
  icon,
  disabled,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
  disabled?: boolean;
}) {
  const fg = active ? colors.onInk : colors.ink;
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      accessibilityLabel={label}
      style={[styles.chip, { backgroundColor: active ? colors.ink : colors.surface }]}
    >
      {icon ? <Ionicons name={icon} size={15} color={fg} /> : null}
      <Text style={{ fontFamily: fonts.semi, fontSize: 14.5, color: fg }}>{label}</Text>
    </Press>
  );
}

/** Two to five mutually exclusive options with a sliding plate behind the selected one. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  /** Names the group for screen readers. */
  label: string;
}) {
  const [w, setW] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const p = useProgress(index, { duration: motion.base, from: index });
  const seg = w / options.length;
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={styles.segmented}
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width - 8)}
    >
      {w > 0 ? (
        <Animated.View
          style={[styles.segmentPlate, { width: seg, transform: [{ translateX: Animated.multiply(p, seg) }] }]}
        />
      ) : null}
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.value === value }}
          style={[styles.center, { flex: 1, height: 44 }]}
        >
          <Text
            numberOfLines={1}
            style={{
              fontFamily: o.value === value ? fonts.bold : fonts.medium,
              fontSize: 14.5,
              color: o.value === value ? colors.ink : colors.inkMuted,
            }}
          >
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Large selectable option for goal, diet, activity and similar single choices. */
export function OptionCard({
  title,
  description,
  icon,
  selected,
  onPress,
  style,
}: {
  title: string;
  description?: string;
  icon?: IconName;
  selected?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Press
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={description ? `${title}. ${description}` : title}
      style={[styles.option, selected && { borderColor: colors.ink }, style]}
    >
      {icon ? <Ionicons name={icon} size={22} color={colors.ink} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={type.subheading}>{title}</Text>
        {description ? <Text style={type.small}>{description}</Text> : null}
      </View>
      <View style={[styles.radio, selected && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
        {selected ? <Ionicons name="checkmark" size={14} color={colors.haldi} /> : null}
      </View>
    </Press>
  );
}

export function Switch({
  value,
  onValueChange,
  label,
  disabled,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const p = useProgress(value ? 1 : 0, { duration: motion.fast, from: value ? 1 : 0 });
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={[styles.track, { backgroundColor: value ? colors.ink : colors.lineStrong }, disabled && { opacity: 0.45 }]}
    >
      <Animated.View
        style={[
          styles.thumb,
          { backgroundColor: value ? colors.haldi : colors.surface },
          { transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] },
        ]}
      />
    </Pressable>
  );
}

/** Minus / value / plus. The caller owns clamping. */
export function Stepper({
  value,
  onDecrease,
  onIncrease,
  label,
  canDecrease = true,
  canIncrease = true,
}: {
  value: string;
  onDecrease: () => void;
  onIncrease: () => void;
  label: string;
  canDecrease?: boolean;
  canIncrease?: boolean;
}) {
  return (
    <View style={styles.stepper}>
      <IconButton icon="remove" label={`Decrease ${label}`} onPress={onDecrease} disabled={!canDecrease} />
      <Text
        style={[type.numberMd, { flex: 1, textAlign: 'center' }]}
        accessibilityLabel={`${label}: ${value}`}
        accessibilityLiveRegion="polite"
      >
        {value}
      </Text>
      <IconButton icon="add" label={`Increase ${label}`} onPress={onIncrease} disabled={!canIncrease} />
    </View>
  );
}

// ---------------------------------------------------------------- Input

export function Field({
  label,
  hideLabel,
  suffix,
  icon,
  error,
  onClear,
  style,
  ...input
}: Omit<TextInputProps, 'style'> & {
  label: string;
  /** Keep the label for screen readers but do not draw it (search fields). */
  hideLabel?: boolean;
  suffix?: string;
  icon?: IconName;
  error?: string;
  onClear?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      {hideLabel ? null : <Text style={[type.smallStrong, { marginBottom: 6 }]}>{label}</Text>}
      <View
        style={[
          styles.field,
          input.multiline && { height: undefined, minHeight: 92, alignItems: 'flex-start', paddingVertical: 12 },
          focused && { borderColor: colors.ink },
          !!error && { borderColor: colors.danger },
        ]}
      >
        {icon ? <Ionicons name={icon} size={20} color={colors.inkMuted} style={{ marginRight: 10 }} /> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.inkSubtle}
          {...input}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          style={[styles.input, input.multiline && { textAlignVertical: 'top', minHeight: 66 }]}
        />
        {suffix ? <Text style={[type.small, { marginLeft: 8 }]}>{suffix}</Text> : null}
        {onClear && input.value ? (
          <IconButton icon="close" label={`Clear ${label}`} tone="bare" size={32} onPress={onClear} />
        ) : null}
      </View>
      {error ? (
        <Text style={[type.caption, { color: colors.danger, marginTop: 5 }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------- Data

export function AnimatedNumber({
  value,
  style,
  format = (n) => Math.round(n).toLocaleString('en-IN'),
}: {
  value: number;
  style?: StyleProp<TextStyle>;
  format?: (n: number) => string;
}) {
  const n = useAnimatedNumber(value, motion.slow, true);
  return (
    <Text style={style} accessibilityLabel={format(value)}>
      {format(n)}
    </Text>
  );
}

/** Horizontal meter. Fill slides on the native driver, so it never triggers layout. */
export function Meter({
  value,
  max,
  color = colors.ink,
  track = colors.sunk,
  height = 10,
  label,
}: {
  value: number;
  max: number;
  color?: string;
  track?: string;
  height?: number;
  label: string;
}) {
  const [w, setW] = useState(0);
  const ratio = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const p = useProgress(ratio);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: Math.round(max), now: Math.round(value) }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}
    >
      <Animated.View
        style={{
          height,
          width: w,
          borderRadius: height / 2,
          backgroundColor: color,
          transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [-w, 0] }) }],
        }}
      />
    </View>
  );
}

/** A number with its unit and caption. */
export function Stat({
  value,
  unit,
  label,
  style,
  onInk,
}: {
  value: string | number;
  unit?: string;
  label: string;
  style?: StyleProp<ViewStyle>;
  onInk?: boolean;
}) {
  return (
    <View style={[{ flex: 1, minWidth: 0 }, style]}>
      <Text style={[type.numberMd, onInk && { color: colors.onInk }]} numberOfLines={1}>
        {value}
        {unit ? <Text style={[type.small, onInk && { color: colors.onInkMuted }]}> {unit}</Text> : null}
      </Text>
      <Text style={[type.caption, { marginTop: 1 }, onInk && { color: colors.onInkMuted }]}>{label}</Text>
    </View>
  );
}

/** FSSAI-style mark: green dot veg, brown dot egg, red triangle non-veg. */
export function DietMark({ diet, size = 16 }: { diet: 'veg' | 'egg' | 'nonveg' | 'vegan'; size?: number }) {
  const c = diet === 'nonveg' ? '#9E2A1B' : diet === 'egg' ? '#A66A00' : '#0B7A3B';
  const inner = size * 0.5;
  const label = { veg: 'Vegetarian', vegan: 'Vegan', egg: 'Contains egg', nonveg: 'Non-vegetarian' }[diet];
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[styles.center, { width: size, height: size, borderWidth: 1.5, borderRadius: 3, borderColor: c }]}
    >
      {diet === 'nonveg' ? (
        <View
          style={{
            borderLeftWidth: inner / 2,
            borderRightWidth: inner / 2,
            borderBottomWidth: inner * 0.9,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: c,
          }}
        />
      ) : (
        <View style={{ width: inner, height: inner, borderRadius: inner / 2, backgroundColor: c }} />
      )}
    </View>
  );
}

/** Protein, carbs and fat as swatch plus grams, in the fixed pigment order. */
export function MacroLine({ protein, carbs, fat, style }: { protein: number; carbs: number; fat: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2 }, style]}>
      {(
        [
          ['Protein', protein, colors.protein],
          ['Carbs', carbs, colors.carbs],
          ['Fat', fat, colors.fat],
        ] as const
      ).map(([name, g, c]) => (
        <View key={name} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
          <Text style={[type.caption, { fontVariant: ['tabular-nums'] }]}>
            {Math.round(g * 10) / 10} g {name.toLowerCase()}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- States

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Reveal style={{ alignItems: 'center', paddingVertical: space[8], paddingHorizontal: space[5] }}>
      {/* An empty katori */}
      <View style={[styles.center, styles.emptyBowl]}>
        {icon ? <Ionicons name={icon} size={26} color={colors.inkMuted} /> : null}
      </View>
      <Text style={[type.heading, { textAlign: 'center', marginTop: 16 }]}>{title}</Text>
      {description ? (
        <Text style={[type.small, { textAlign: 'center', marginTop: 4, maxWidth: 300 }]}>{description}</Text>
      ) : null}
      {action ? <View style={{ marginTop: 18 }}>{action}</View> : null}
    </Reveal>
  );
}

/** Inline problem or notice. Use for form-level and AI errors. */
export function Notice({ tone = 'danger', children }: { tone?: 'danger' | 'info'; children: ReactNode }) {
  const danger = tone === 'danger';
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: danger ? colors.dangerSoft : colors.haldiSoft }]}
    >
      <Ionicons
        name={danger ? 'alert-circle' : 'information-circle'}
        size={19}
        color={danger ? colors.danger : colors.haldiText}
      />
      <Text style={[type.small, { flex: 1, color: colors.ink }]}>{children}</Text>
    </View>
  );
}

export function Skeleton({
  width = '100%',
  height,
  style,
}: {
  width?: number | `${number}%`;
  height: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const [o] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 0.45, duration: 700, useNativeDriver: true }),
        Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [o, reduce]);
  return (
    <Animated.View
      style={[{ width, height, borderRadius: Math.min(height / 2, radius.md), backgroundColor: colors.sunk, opacity: o }, style]}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  inner: { paddingHorizontal: space[5], paddingBottom: space[10], width: '100%', maxWidth: 720, alignSelf: 'center' },
  innerWide: { maxWidth: 1120, paddingHorizontal: space[10], paddingTop: space[4] },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: space[4], paddingBottom: space[5] },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: space[8],
    marginBottom: space[3],
  },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  card: { borderRadius: radius.lg, padding: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 10 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.pill,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1, // keeps inactive chips visible on white sheets
    borderColor: colors.line,
  },
  segmented: { flexDirection: 'row', backgroundColor: colors.sunk, borderRadius: radius.pill, padding: 4 },
  segmentPlate: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...shadows.raised,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { width: 52, height: 32, borderRadius: 16, padding: 4 },
  thumb: { width: 24, height: 24, borderRadius: 12 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    padding: 5,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    fontFamily: fonts.semi,
    fontSize: 16,
    color: colors.ink,
    // The field border is the focus indicator on web
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  emptyBowl: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 6,
    borderColor: colors.line,
  },
  notice: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.md },
});
