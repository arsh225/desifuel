import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { useReducedMotion } from '@/motion';
import { motion } from '@/theme';

/** Counts smoothly to `target`. Jumps straight there when reduced motion is on. */
export function useAnimatedNumber(target: number, duration: number = motion.slow, animateOnMount = false) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(animateOnMount ? 0 : target);
  const current = useRef(animateOnMount ? 0 : target);

  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    const anim = new Animated.Value(0);
    const sub = anim.addListener(({ value: p }) => {
      current.current = from + (target - from) * p;
      setDisplay(current.current);
    });
    Animated.timing(anim, {
      toValue: 1,
      duration: reduce ? 0 : duration,
      easing: motion.out,
      useNativeDriver: false,
    }).start();
    return () => {
      anim.removeListener(sub);
      anim.stopAnimation();
    };
  }, [target, duration, reduce]);

  return display;
}
