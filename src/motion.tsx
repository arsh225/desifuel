import React, { ReactNode, useEffect, useState, useSyncExternalStore } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { motion } from './theme';

// One subscription for the whole app instead of one per animated component.
let reduced = false;
const listeners = new Set<() => void>();
const setReduced = (v: boolean) => {
  reduced = v;
  listeners.forEach((l) => l());
};
AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);

export function useReducedMotion() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => reduced,
    () => false
  );
}

/** 0 to 1 progress that eases to `to` whenever it changes. Native driven: use for transform/opacity only. */
export function useProgress(
  to: number,
  { duration = motion.slow, delay = 0, from = 0 }: { duration?: number; delay?: number; from?: number } = {}
) {
  const reduce = useReducedMotion();
  const [value] = useState(() => new Animated.Value(from));
  useEffect(() => {
    const anim = Animated.timing(value, {
      toValue: to,
      duration: reduce ? 0 : duration,
      delay: reduce ? 0 : delay,
      easing: motion.out,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [value, to, duration, delay, reduce]);
  return value;
}

/** Entrance: fade and settle. `index` staggers siblings. */
export function Reveal({
  children,
  index = 0,
  style,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useProgress(1, { duration: 420, delay: Math.min(index, 8) * motion.stagger });
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: p,
          transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Pressable that gives under the finger. Use for every tappable surface. */
export function Press({
  children,
  style,
  scaleTo = 0.97,
  disabled,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}) {
  const reduce = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const to = (toValue: number) =>
    Animated.spring(scale, { toValue, speed: 40, bounciness: 0, useNativeDriver: true }).start();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        if (!reduce) to(scaleTo);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        rest.onPressOut?.(e);
      }}
      style={[style, disabled && { opacity: 0.45 }, { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}
