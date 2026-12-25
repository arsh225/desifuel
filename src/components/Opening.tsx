import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useReducedMotion } from '@/motion';
import { useStore } from '@/store';
import { colors, motion, type } from '@/theme';
import { ThaliMark } from './Thali';

/**
 * Cold-start reveal: the thali is served, then the haldi field lifts off the app.
 * Runs over the already mounted app, so it hides loading instead of adding to it.
 */
export function Opening() {
  const { loading } = useStore();
  const reduce = useReducedMotion();
  const [done, setDone] = useState(false);
  const [land] = useState(() => new Animated.Value(0));
  const [lift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (loading) return;
    const t = (v: Animated.Value, duration: number, delay = 0) =>
      Animated.timing(v, {
        toValue: 1,
        duration: reduce ? 0 : duration,
        delay: reduce ? 0 : delay,
        easing: motion.out,
        useNativeDriver: true,
      });
    const seq = Animated.sequence([t(land, 520), t(lift, 420, 320)]);
    seq.start(({ finished }) => finished && setDone(true));
    return () => seq.stop();
  }, [loading, reduce, land, lift]);

  if (done) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        styles.field,
        { opacity: lift.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1, 0] }) },
      ]}
    >
      <Animated.View
        style={{
          transform: [
            { perspective: 800 },
            { rotateX: land.interpolate({ inputRange: [0, 1], outputRange: ['64deg', '0deg'] }) },
            { scale: Animated.add(land.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }), Animated.multiply(lift, 0.5)) },
          ],
        }}
      >
        <ThaliMark size={168} />
      </Animated.View>
      <Animated.View style={{ opacity: land, marginTop: 24 }}>
        <Text style={type.display}>DesiFuel</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  field: { backgroundColor: colors.haldi, alignItems: 'center', justifyContent: 'center' },
});
