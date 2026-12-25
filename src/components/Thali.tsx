import React, { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Press, useProgress } from '@/motion';
import { colors, fonts, motion, type } from '@/theme';
import { AnimatedNumber } from './ui';
import { useAnimatedNumber } from './useAnimatedNumber';

/** Brushed steel plate: outer rim, pressed groove, inner well. Shared by the instrument and the mark. */
export function SteelPlate({ size, rim = size * 0.075, id = 'plate' }: { size: number; rim?: number; id?: string }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`${id}-rim`} x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.35" stopColor="#C9D2D6" />
          <Stop offset="0.55" stopColor="#F4F7F8" />
          <Stop offset="1" stopColor="#A9B6BC" />
        </LinearGradient>
        <LinearGradient id={`${id}-well`} x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor="#D5DDE1" />
          <Stop offset="0.45" stopColor="#F7F9FA" />
          <Stop offset="1" stopColor="#E6EBED" />
        </LinearGradient>
      </Defs>
      <Circle cx={c} cy={c} r={c - 0.5} fill={`url(#${id}-rim)`} />
      <Circle cx={c} cy={c} r={c - rim} fill={`url(#${id}-well)`} stroke="#B4C0C6" strokeWidth={1} />
    </Svg>
  );
}

/**
 * Steel bowl seen from above. The food surface widens as the bowl fills;
 * its area, not its radius, is proportional to `ratio`.
 */
export function Katori({
  size,
  ratio,
  color,
  delay = 0,
  id,
}: {
  size: number;
  ratio: number;
  color: string;
  delay?: number;
  id: string;
}) {
  const p = useProgress(Math.sqrt(Math.min(Math.max(ratio, 0), 1)), { duration: 900, delay });
  const well = size * 0.84;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`${id}-lip`} x1="0.1" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.5" stopColor="#B9C4C9" />
            <Stop offset="1" stopColor="#EEF2F3" />
          </LinearGradient>
          <LinearGradient id={`${id}-in`} x1="0.1" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor="#AAB6BC" />
            <Stop offset="1" stopColor="#E3E9EB" />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2 - 0.5} fill={`url(#${id}-lip)`} />
        <Circle cx={size / 2} cy={size / 2} r={well / 2} fill={`url(#${id}-in)`} />
      </Svg>
      <Animated.View
        style={{ width: well, height: well, borderRadius: well / 2, backgroundColor: color, transform: [{ scale: p }] }}
      />
    </View>
  );
}

export interface ThaliData {
  kcal: number;
  kcalTarget: number;
  burned: number;
  protein: number;
  proteinTarget: number;
  carbs: number;
  carbTarget: number;
  fat: number;
  fatTarget: number;
}

/**
 * The home instrument. The rim fills with calories eaten; each katori fills with one macro.
 * Tap the centre to switch between calories left and calories eaten.
 */
export function Thali({ data, size }: { data: ThaliData; size: number }) {
  const [showEaten, setShowEaten] = useState(false);
  // Matches the store's own arithmetic: exercise adds to the day's allowance.
  const allowance = data.kcalTarget + data.burned;
  const left = allowance - data.kcal;
  const over = left < 0;
  const ratio = allowance > 0 ? Math.min(data.kcal / allowance, 1) : 0;
  const pct = useAnimatedNumber(ratio, 1000, true);

  const c = size / 2;
  const rim = size * 0.075;
  const r = c - rim / 2;
  const circ = 2 * Math.PI * r;
  const bowl = size * 0.235;
  const orbit = size * 0.275;
  const k = size / 340;

  const bowls = [
    { key: 'protein', label: 'Protein', value: data.protein, target: data.proteinTarget, color: colors.protein, angle: -155 },
    { key: 'carbs', label: 'Carbs', value: data.carbs, target: data.carbTarget, color: colors.carbs, angle: -90 },
    { key: 'fat', label: 'Fat', value: data.fat, target: data.fatTarget, color: colors.fat, angle: -25 },
  ];

  return (
    <View style={{ width: size, height: size }}>
      <SteelPlate size={size} rim={rim} />
      {/* Rotated wrapper: SVG rotation is unreliable across react-native-svg targets */}
      <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]} pointerEvents="none">
        <Svg width={size} height={size}>
          {pct > 0.002 ? (
            <Circle
              cx={c}
              cy={c}
              r={r}
              stroke={over ? colors.danger : colors.ink}
              strokeWidth={rim * 0.62}
              strokeLinecap="round"
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={circ * (1 - pct)}
              fill="none"
            />
          ) : null}
        </Svg>
      </View>

      {bowls.map((b, i) => {
        const a = (b.angle * Math.PI) / 180;
        const w = size * 0.3;
        return (
          <View
            key={b.key}
            accessible
            accessibilityLabel={`${b.label}: ${b.value} of ${b.target} grams`}
            style={{
              position: 'absolute',
              width: w,
              alignItems: 'center',
              left: c + orbit * Math.cos(a) - w / 2,
              top: c + orbit * Math.sin(a) - bowl / 2 - size * 0.02,
            }}
          >
            <Katori id={b.key} size={bowl} ratio={b.target ? b.value / b.target : 0} color={b.color} delay={250 + i * 110} />
            <Text style={{ fontFamily: fonts.semi, fontSize: 13 * k, lineHeight: 16 * k, color: colors.ink, marginTop: 4 * k }}>
              {b.label}
            </Text>
            <Text
              style={{
                fontFamily: fonts.medium,
                fontSize: 12.5 * k,
                lineHeight: 15 * k,
                color: colors.inkMuted,
                fontVariant: ['tabular-nums'],
              }}
            >
              {b.value}/{b.target} g
            </Text>
          </View>
        );
      })}

      <Press
        onPress={() => setShowEaten((v) => !v)}
        accessibilityLabel={
          over
            ? `${-left} calories over. ${data.kcal} eaten of ${allowance}`
            : `${left} calories left. ${data.kcal} eaten of ${allowance}`
        }
        accessibilityHint="Switches between calories left and eaten"
        style={{ position: 'absolute', left: size * 0.17, right: size * 0.17, top: size * 0.605, alignItems: 'center' }}
      >
        <AnimatedNumber
          value={showEaten ? data.kcal : Math.abs(left)}
          style={[
            type.numberHero,
            { fontSize: 60 * k, lineHeight: 58 * k },
            over && !showEaten && { color: colors.danger },
          ]}
        />
        <Text style={{ fontFamily: fonts.semi, fontSize: 15 * k, lineHeight: 19 * k, color: colors.ink }}>
          {showEaten ? 'kcal eaten' : over ? 'kcal over' : 'kcal left'}
        </Text>
        <Text style={[type.caption, { fontSize: 12.5 * k, lineHeight: 16 * k }]}>
          of {allowance.toLocaleString('en-IN')}
        </Text>
      </Press>
    </View>
  );
}

/** Brand mark: the same thali, reduced. `filled` (0 to 3) bowls are served; onboarding fills them one by one. */
export function ThaliMark({ size = 120, filled = 3 }: { size?: number; filled?: number }) {
  const bowl = size * 0.29;
  const orbit = size * 0.215;
  const pigments = [colors.protein, colors.carbs, colors.fat];
  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel="DesiFuel" accessibilityRole="image">
      <SteelPlate size={size} id="mark" />
      {pigments.map((color, i) => {
        const a = ((-90 + i * 120) * Math.PI) / 180;
        return (
          <View
            key={color}
            style={{
              position: 'absolute',
              left: size / 2 + orbit * Math.cos(a) - bowl / 2,
              top: size / 2 + orbit * Math.sin(a) - bowl / 2,
            }}
          >
            <Katori id={`mark${i}`} size={bowl} ratio={i < filled ? 0.86 : 0} color={color} delay={i * motion.stagger * 2} />
          </View>
        );
      })}
    </View>
  );
}
