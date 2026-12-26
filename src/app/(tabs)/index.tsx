import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Animated, Keyboard, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AIUnifiedChat } from '@/components/AIUnifiedChat';
import { Thali } from '@/components/Thali';
import {
  AnimatedNumber,
  Button,
  Card,
  Columns,
  DietMark,
  Divider,
  IconButton,
  Row,
  SectionTitle,
  Stat,
  useWide,
  type IconName,
} from '@/components/ui';
import { tipForDay } from '@/data/tips';
import { greeting, lastNDays, prettyDate, round1, weekdayShort } from '@/format';
import { useFoodDatabase } from '@/hooks/useFoodDatabase';
import { Press, Reveal, useProgress, useReducedMotion } from '@/motion';
import { dateKey, streakOf, totals, useExerciseName, useStore } from '@/store';
import { colors, fonts, radius, space, type } from '@/theme';
import { MEALS, mealForNow, MealType } from '@/types';

export default function HomeScreen() {
  const router = useRouter();
  const wide = useWide();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { profile, logs, getDay, addWater } = useStore();
  const nameOf = useExerciseName();
  const { database } = useFoodDatabase();
  const today = dateKey();
  const day = getDay(today);
  const t = totals(day);
  const streak = streakOf(logs, today);
  const tip = tipForDay(today);
  const meal = mealForNow();

  const userDiet = profile?.diet ?? 'veg';
  const remaining = (profile?.calorieTarget ?? 0) - t.kcal + t.burned;
  const proteinLeft = Math.max(0, (profile?.proteinTarget ?? 0) - t.protein);
  const suggestions = useMemo(() => {
    if (!database) return [];
    if (proteinLeft < 12 || remaining <= 120) return [];
    const dietOk = (diet: 'veg' | 'egg' | 'nonveg' | 'vegan') =>
      userDiet === 'nonveg'
        ? true
        : userDiet === 'eggetarian'
          ? diet !== 'nonveg'
          : userDiet === 'vegan'
            ? diet === 'veg' || diet === 'vegan'
            : diet === 'veg';
    return database.items
      .filter((f) => f.category !== 'Sweets' && f.category !== 'Drinks')
      .filter((f) => dietOk(f.diet))
      .filter((f) => Math.round((f.kcal * f.servingGrams) / 100) <= remaining)
      .map((f) => ({ food: f, density: f.protein / Math.max(f.kcal, 1) }))
      .sort((a, b) => b.density - a.density)
      .slice(0, 2)
      .map((s) => s.food);
  }, [database, remaining, proteinLeft, userDiet]);

  const addFood = (m: MealType, food?: string) =>
    router.push({ pathname: '/add-food', params: food ? { meal: m, date: today, food } : { meal: m, date: today } });

  // The plate lies back in perspective as it scrolls away, and lands flat on arrival.
  const [scrollY] = useState(() => new Animated.Value(0));
  const land = useProgress(1, { duration: 900 });
  const size = wide ? 400 : Math.min(width - 32, 380);
  const plate = (
    <Animated.View
      style={{
        width: size,
        height: size,
        alignSelf: 'center',
        transform: reduce
          ? []
          : [
              { perspective: 1000 },
              { translateY: scrollY.interpolate({ inputRange: [0, 400], outputRange: [0, 24], extrapolate: 'clamp' }) },
              { rotateX: scrollY.interpolate({ inputRange: [0, 400], outputRange: ['0deg', '46deg'], extrapolate: 'clamp' }) },
              { rotateX: land.interpolate({ inputRange: [0, 1], outputRange: ['48deg', '0deg'] }) },
            ],
      }}
    >
      <Thali
        size={size}
        data={{
          kcal: t.kcal,
          kcalTarget: profile?.calorieTarget ?? 0,
          burned: t.burned,
          protein: t.protein,
          proteinTarget: profile?.proteinTarget ?? 0,
          carbs: t.carbs,
          carbTarget: profile?.carbTarget ?? 0,
          fat: t.fat,
          fatTarget: profile?.fatTarget ?? 0,
        }}
      />
    </Animated.View>
  );

  const meals = (
    <Reveal index={2}>
      <SectionTitle title="Today’s meals" action="Diary" onAction={() => router.push('/(tabs)/diary')} />
      <Card style={{ paddingVertical: 6 }}>
        {MEALS.map((m, i) => {
          const items = day.meals[m.key];
          const kcal = items.reduce((s, f) => s + f.kcal, 0);
          return (
            <View key={m.key}>
              {i ? <Divider inset={36} /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Row
                  style={{ flex: 1 }}
                  leading={<Ionicons name={m.icon as IconName} size={22} color={colors.ink} />}
                  title={m.label}
                  subtitle={items.length ? items.map((f) => f.name).join(', ') : 'Nothing yet'}
                  accessibilityLabel={`${m.label}, ${items.length ? `${kcal} calories` : 'nothing logged'}. Open diary`}
                  onPress={() => router.push('/(tabs)/diary')}
                  trailing={items.length ? <Text style={type.numberSm}>{kcal}</Text> : null}
                />
                <IconButton
                  icon="add"
                  label={`Add to ${m.label.toLowerCase()}`}
                  tone={m.key === meal ? 'haldi' : 'quiet'}
                  size={38}
                  onPress={() => addFood(m.key)}
                  style={{ marginLeft: 14 }}
                />
              </View>
            </View>
          );
        })}
      </Card>
    </Reveal>
  );

  const gap = suggestions.length ? (
    <View>
      <SectionTitle title={`${proteinLeft} g protein to go`} />
      <Text style={[type.small, { marginTop: -8, marginBottom: 12 }]}>
        The most protein for your remaining {remaining.toLocaleString('en-IN')} kcal.
      </Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {suggestions.map((f) => (
          <Press
            key={f.id}
            onPress={() => addFood(meal, f.id)}
            accessibilityLabel={`Add ${f.name}`}
            style={styles.suggestion}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <DietMark diet={f.diet} />
              <Ionicons name="add" size={20} color={colors.ink} />
            </View>
            <Text style={[type.subheading, { marginTop: 12 }]} numberOfLines={2}>
              {f.name}
            </Text>
            <Text style={type.caption}>{f.servingLabel}</Text>
            <View style={{ flex: 1 }} />
            <Text style={[type.numberMd, { color: colors.protein, marginTop: 12 }]}>
              {round1((f.protein * f.servingGrams) / 100)} g
            </Text>
            <Text style={type.caption}>{Math.round((f.kcal * f.servingGrams) / 100)} kcal</Text>
          </Press>
        ))}
      </View>
    </View>
  ) : null;

  const topBar = (
    <View style={styles.topBar}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[type.smallStrong, { color: wide ? colors.inkMuted : colors.ink }]}>
          {greeting()} · {prettyDate(today)}
        </Text>
        <Text style={type.title} numberOfLines={1} accessibilityRole="header">
          Namaste, {profile?.name?.split(' ')[0] || 'dost'}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel={`${streak} day logging streak`}
        style={[styles.streak, wide && { backgroundColor: colors.surface }]}
      >
        <Ionicons name="flame" size={17} color={colors.ink} />
        <Text style={type.numberSm}>{streak}</Text>
      </View>
    </View>
  );

  const stats = (
    <Reveal index={1} style={styles.stats}>
      <Stat value={t.burned} unit="kcal" label="burned" />
      <Stat value={MEALS.reduce((n, m) => n + day.meals[m.key].length, 0)} label="foods logged" />
      <Stat value={day.workouts.length} label={day.workouts.length === 1 ? 'workout' : 'workouts'} />
    </Reveal>
  );

  const water = (
    <Water
      ml={day.waterMl}
      target={profile?.waterTargetMl ?? 0}
      onAdd={(ml) => {
        addWater(today, ml);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }}
    />
  );

  const rest = (
    <>
      <Week
        days={lastNDays(7).map((k) => ({ key: k, kcal: totals(logs[k]).kcal }))}
        target={profile?.calorieTarget ?? 0}
        today={today}
        onOpen={() => router.push('/(tabs)/progress')}
      />
      <SectionTitle title="Move" />
      <Card onPress={() => router.push('/(tabs)/exercise')} accessibilityLabel="Log a workout">
        <Row
          style={{ paddingVertical: 0 }}
          leading={<Ionicons name="barbell" size={24} color={colors.ink} />}
          title={day.workouts.length ? day.workouts.map((w) => nameOf(w.exerciseId, w.name)).join(', ') : 'Log a workout'}
          subtitle={
            day.workouts.length
              ? `${day.workouts.reduce((s, w) => s + w.minutes, 0)} min today`
              : 'What you burn is added to what you can eat'
          }
          trailing={<Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />}
        />
      </Card>
    </>
  );

  // Typing a question brings the section to the top, clear of the keyboard and with room for the answer.
  const scroller = useRef<ScrollViewInstance>(null);
  const askY = useRef(0);
  const ask = (
    <View
      onLayout={(e) => {
        askY.current = e.nativeEvent.layout.y;
      }}
    >
      <SectionTitle title="Ask DesiFuel" />
      <AIUnifiedChat
        compact
        onFocus={() => {
          if (wide) return;
          // Only after the window has resized is there room to scroll this far.
          const sub = Keyboard.addListener('keyboardDidShow', () => {
            sub.remove();
            setTimeout(() => scroller.current?.scrollTo({ y: askY.current - insets.top, animated: !reduce }), 100);
          });
        }}
      />
      <SectionTitle title="Desi tip" />
      <Text style={type.subheading}>{tip.title}</Text>
      <Text style={[type.body, { color: colors.inkMuted, marginTop: 4, maxWidth: 560 }]}>{tip.body}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Animated.ScrollView
        ref={scroller}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
      >
        {wide ? (
          <View style={styles.wideInner}>
            {topBar}
            <Columns
              left={
                <>
                  <View style={styles.wideHero}>{plate}</View>
                  {stats}
                  {gap}
                  {ask}
                </>
              }
              right={
                <>
                  {meals}
                  {water}
                  {rest}
                </>
              }
            />
          </View>
        ) : (
          <>
            {/* Haldi field behind the greeting and the top half of the plate; extends up for overscroll */}
            <View style={[styles.field, { height: 600 + insets.top + 88 + size * 0.56 }]} />
            <View style={[styles.inner, { paddingTop: insets.top }]}>
              {topBar}
              {plate}
              {stats}
              {meals}
              {gap}
              {water}
              {rest}
              {ask}
            </View>
          </>
        )}
      </Animated.ScrollView>
      {/* Steel behind the status bar once the haldi field has scrolled past it */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.statusBar,
          {
            height: insets.top,
            opacity: scrollY.interpolate({
              inputRange: [size * 0.56 + 48, size * 0.56 + 88],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
      />
    </View>
  );
}

/** Steel tumbler that fills as you drink. */
function Water({ ml, target, onAdd }: { ml: number; target: number; onAdd: (ml: number) => void }) {
  const ratio = target ? Math.min(ml / target, 1) : 0;
  const p = useProgress(ratio);
  return (
    <View>
      <SectionTitle title="Water" />
      <Card style={{ flexDirection: 'row', gap: 20, alignItems: 'center' }}>
        <View style={styles.glass} accessible accessibilityLabel={`${ml} of ${target} millilitres`}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: colors.water,
                transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [GLASS, 0] }) }],
              },
            ]}
          />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text>
            <AnimatedNumber value={ml} style={type.numberLg} format={(n) => (n / 1000).toFixed(2)} />
            <Text style={type.small}> of {target / 1000} L</Text>
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Button label="+250 ml" size="sm" variant="quiet" onPress={() => onAdd(250)} style={{ flex: 1, paddingHorizontal: 8 }} />
            <Button label="+500 ml" size="sm" variant="quiet" onPress={() => onAdd(500)} style={{ flex: 1, paddingHorizontal: 8 }} />
          </View>
        </View>
      </Card>
    </View>
  );
}

function Week({
  days,
  target,
  today,
  onOpen,
}: {
  days: { key: string; kcal: number }[];
  target: number;
  today: string;
  onOpen: () => void;
}) {
  const max = Math.max(target * 1.15, ...days.map((d) => d.kcal), 1);
  return (
    <View>
      <SectionTitle title="This week" action="Progress" onAction={onOpen} />
      <Card>
        <View style={{ height: BARS, flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <View style={[styles.goalLine, { bottom: (target / max) * BARS }]} />
          {days.map((d, i) => (
            <WeekBar key={d.key} height={(d.kcal / max) * BARS} index={i} isToday={d.key === today} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
          {days.map((d) => (
            <View key={d.key} style={{ flex: 1, alignItems: 'center' }}>
              <Text
                numberOfLines={1}
                style={[type.caption, d.key === today && { fontFamily: fonts.bold, color: colors.ink }]}
              >
                {weekdayShort(d.key)}
              </Text>
            </View>
          ))}
        </View>
        <Text style={[type.caption, { marginTop: 10 }]}>
          Dashed line is your {target.toLocaleString('en-IN')} kcal target
        </Text>
      </Card>
    </View>
  );
}

function WeekBar({ height, index, isToday }: { height: number; index: number; isToday: boolean }) {
  const p = useProgress(1, { delay: 200 + index * 45 });
  return (
    <View style={{ flex: 1, height, overflow: 'hidden' }}>
      <Animated.View
        style={{
          flex: 1,
          borderTopLeftRadius: 5,
          borderTopRightRadius: 5,
          backgroundColor: isToday ? colors.haldi : colors.lineStrong,
          transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
        }}
      />
    </View>
  );
}

const GLASS = 104;
const BARS = 96;

const styles = StyleSheet.create({
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.bg },
  inner: { paddingHorizontal: space[5], paddingBottom: space[10], width: '100%', maxWidth: 720, alignSelf: 'center' },
  wideInner: { width: '100%', maxWidth: 1120, alignSelf: 'center', padding: space[10], paddingTop: space[6] },
  wideHero: { backgroundColor: colors.haldi, borderRadius: radius.xl, paddingVertical: space[8], overflow: 'hidden' },
  field: {
    position: 'absolute',
    top: -600,
    left: 0,
    right: 0,
    backgroundColor: colors.haldi,
  },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 14, paddingBottom: 18 },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.haldiPressed,
  },
  stats: { flexDirection: 'row', gap: 12, marginTop: space[6] },
  suggestion: { flex: 1, minHeight: 176, padding: 16, borderRadius: radius.lg, backgroundColor: colors.surface },
  glass: {
    width: 68,
    height: GLASS,
    borderWidth: 4,
    borderTopWidth: 0,
    borderColor: colors.lineStrong,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.inkMuted,
    zIndex: 1,
  },
});
