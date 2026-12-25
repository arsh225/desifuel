import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import React, { useEffect, useState } from 'react';
import { Animated, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useProgress } from '@/motion';
import { dateKey } from '@/store';
import { colors, fonts, motion, radius, space, type } from '@/theme';
import { mealForNow } from '@/types';
import { ThaliMark } from './Thali';
import { Button, IconButton, useWide, type IconName } from './ui';

const TABS: Record<string, { label: string; icon: IconName; active: IconName }> = {
  index: { label: 'Today', icon: 'today-outline', active: 'today' },
  diary: { label: 'Diary', icon: 'book-outline', active: 'book' },
  exercise: { label: 'Move', icon: 'barbell-outline', active: 'barbell' },
  progress: { label: 'Progress', icon: 'stats-chart-outline', active: 'stats-chart' },
  profile: { label: 'You', icon: 'person-outline', active: 'person' },
};

const logFood = () => router.push({ pathname: '/add-food', params: { meal: mealForNow(), date: dateKey() } });

/** Android resizes the window for the keyboard, which would lift the bar over the field being typed in. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setOpen(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return open;
}

/** Docked bar with a persistent log button on phones; labelled side rail on wide screens. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const wide = useWide();
  const typing = useKeyboardOpen();
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const p = useProgress(state.index, { duration: motion.base, from: state.index });
  const seg = w / state.routes.length;

  const items = state.routes.map((route, i) => {
    const focused = state.index === i;
    const tab = TABS[route.name];
    if (!tab) return null;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: focused }}
        onPress={() => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigateToTab(route.key);
        }}
        style={wide ? [styles.railItem, focused && { backgroundColor: colors.sunk }] : styles.item}
      >
        <Ionicons name={focused ? tab.active : tab.icon} size={22} color={focused ? colors.ink : colors.inkMuted} />
        <Text
          numberOfLines={1}
          style={{
            fontFamily: focused ? fonts.bold : fonts.medium,
            fontSize: wide ? 16 : 11.5,
            color: focused ? colors.ink : colors.inkMuted,
          }}
        >
          {tab.label}
        </Text>
      </Pressable>
    );
  });

  if (wide)
    return (
      <View style={[styles.rail, { paddingTop: insets.top + space[6] }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: space[6], paddingLeft: 6 }}>
          <ThaliMark size={42} />
          <Text style={type.heading}>DesiFuel</Text>
        </View>
        <Button label="Log food" icon="add" onPress={logFood} style={{ marginBottom: space[4] }} />
        <View accessibilityRole="tablist" style={{ gap: 4 }}>
          {items}
        </View>
      </View>
    );

  if (typing) return null;
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View accessibilityRole="tablist" style={styles.items} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? (
          <Animated.View
            style={[styles.notch, { left: seg / 2 - 14, transform: [{ translateX: Animated.multiply(p, seg) }] }]}
          />
        ) : null}
        {items}
      </View>
      <IconButton icon="add" label="Log food" tone="haldi" size={52} onPress={logFood} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
    paddingRight: 14,
    backgroundColor: colors.surface,
  },
  items: { flex: 1, flexDirection: 'row' },
  item: { flex: 1, height: 62, alignItems: 'center', justifyContent: 'center', gap: 2 },
  notch: { position: 'absolute', top: 0, width: 28, height: 4, borderRadius: 2, backgroundColor: colors.ink },
  rail: { width: 232, paddingHorizontal: 16, backgroundColor: colors.surface },
  railItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
  },
});
