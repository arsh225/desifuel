import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import React, { ReactNode, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { MacroTrendChart, WeeklyCalories, WeightChart } from '@/components/Charts';
import { Sheet, useToast } from '@/components/feedback';
import {
  AnimatedNumber,
  Button,
  Card,
  Columns,
  EmptyState,
  Field,
  IconButton,
  Screen,
  SectionTitle,
  Segmented,
  Stat,
  useWide,
} from '@/components/ui';
import { lastNDays, prettyShort, round1, weekdayShort } from '@/format';
import { Reveal } from '@/motion';
import { dateKey, streakOf, totals, useStore } from '@/store';
import { colors, space, type } from '@/theme';
import { Goal } from '@/types';

const RANGES = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

const int = (n: number) => Math.round(n).toLocaleString('en-IN');
const plural = (n: number, word: string) => `${int(n)} ${word}${n === 1 ? '' : 's'}`;
const change = (kg: number, since: string) =>
  kg === 0 ? `No change since ${since}` : `${Math.abs(kg)} kg ${kg < 0 ? 'down' : 'up'} since ${since}`;

/** Is the weight change over the period what the goal asks for? */
const verdict = (goal: Goal, kg: number) => {
  if (goal === 'maintain')
    return Math.abs(kg) <= 1 ? 'Holding steady, which is your goal.' : 'Your goal is to hold steady.';
  const good = goal === 'lose' ? kg < 0 : kg > 0;
  const aim = goal === 'lose' ? 'losing fat' : 'gaining muscle';
  return good ? `The right direction for ${aim}.` : `Not yet moving towards ${aim}.`;
};

export default function ProgressScreen() {
  const { profile, logs, getDay, setWeight } = useStore();
  const toast = useToast();
  const wide = useWide();
  const today = dateKey();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [rangeDays, setRangeDays] = useState(30);

  const points = Object.entries(logs)
    .filter(([, d]) => d.weightKg != null)
    .map(([key, d]) => ({ key, kg: d.weightKg as number }))
    .sort((a, b) => (a.key < b.key ? -1 : 1));

  const currentWeight = points.length ? points[points.length - 1].kg : (profile?.weightKg ?? 0);
  const firstWeight = points.length ? points[0].kg : currentWeight;
  const delta = round1(currentWeight - firstWeight);
  const rangePoints = points.slice(-rangeDays);
  const weightStart = rangePoints[0]?.kg ?? currentWeight;
  const weightDelta = round1(currentWeight - weightStart);

  const rangeData = useMemo(
    () =>
      lastNDays(rangeDays, today).map((key) => {
        const day = getDay(key);
        const t = totals(day);
        return {
          key,
          label: weekdayShort(key),
          kcal: t.kcal,
          protein: t.protein,
          carbs: t.carbs,
          fat: t.fat,
          waterMl: day.waterMl,
          workouts: day.workouts.length,
          burned: t.burned,
          minutes: day.workouts.reduce((s, w) => s + w.minutes, 0),
          isToday: key === today,
        };
      }),
    [rangeDays, getDay, today]
  );

  if (!profile) return null;

  type NumericKey = 'kcal' | 'protein' | 'carbs' | 'fat' | 'waterMl' | 'workouts' | 'burned' | 'minutes';
  const sum = (k: NumericKey) => rangeData.reduce((s, d) => s + d[k], 0);
  const avg = (k: NumericKey) => Math.round(sum(k) / rangeData.length);
  const totalWorkouts = sum('workouts');
  const totalBurned = sum('burned');
  const totalMinutes = sum('minutes');
  const loggedDays = rangeData.filter((d) => d.kcal > 0).length;
  const waterDays = rangeData.filter((d) => d.waterMl > 0).length;
  const streak = streakOf(logs, today);
  const target = profile.calorieTarget;
  const onTargetDays = rangeData.filter((d) => d.kcal > 0 && Math.abs(d.kcal - target) <= target * 0.1).length;
  const proteinHitDays = rangeData.filter((d) => d.kcal > 0 && d.protein >= profile.proteinTarget).length;

  // On screen, averages cover only the days that were logged: an empty day is missing data, not a fast.
  const perLogged = (k: NumericKey) => (loggedDays ? Math.round(sum(k) / loggedDays) : 0);
  const eaten = perLogged('kcal');
  const gap = eaten - target;

  const openWeight = () => {
    setDraft(String(round1(currentWeight)));
    setError('');
    setOpen(true);
  };
  const nudge = (by: number) => {
    setDraft(String(round1(Math.min(300, Math.max(25, (parseFloat(draft) || currentWeight) + by)))));
    setError('');
  };
  const saveWeight = () => {
    const kg = parseFloat(draft);
    if (!kg || kg < 25 || kg > 300) {
      setError('Enter a weight between 25 and 300 kg');
      return;
    }
    setWeight(today, round1(kg));
    setOpen(false);
    toast(`${round1(kg)} kg saved for today`);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  const handleExport = async () => {
    const json = JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        profile: {
          name: profile.name,
          age: profile.age,
          sex: profile.sex,
          heightCm: profile.heightCm,
          weightKg: profile.weightKg,
          activity: profile.activity,
          goal: profile.goal,
          diet: profile.diet,
          calorieTarget: profile.calorieTarget,
          proteinTarget: profile.proteinTarget,
          carbTarget: profile.carbTarget,
          fatTarget: profile.fatTarget,
          waterTargetMl: profile.waterTargetMl,
        },
        weightHistory: points.map((p) => ({ date: p.key, weightKg: p.kg })),
        rangeSummary: {
          rangeDays,
          avgKcal: avg('kcal'),
          avgProtein: avg('protein'),
          avgCarbs: avg('carbs'),
          avgFat: avg('fat'),
          avgWater: avg('waterMl'),
          totalWorkouts,
          totalBurned,
          totalMinutes,
          loggedDays,
          onTargetDays,
          proteinHitDays,
          streak,
          weightDelta,
        },
        dailyData: rangeData.map(({ key, label: _label, isToday: _isToday, ...d }) => ({ date: key, ...d })),
      },
      null,
      2
    );
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(json);
        toast('Copied to your clipboard as JSON');
      } else {
        // Android's share sheet needs a real file: it ignores data: links
        const file = new File(Paths.cache, `desifuel-progress-${dateKey()}.json`);
        file.create({ overwrite: true });
        file.write(json);
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          UTI: 'public.json',
          dialogTitle: `DesiFuel progress, last ${rangeDays} days`,
        });
      }
    } catch (e) {
      console.error('Export failed:', e);
      toast('Could not export your data');
    }
  };

  const nothingLogged = (what: string) => (
    <Text style={[type.body, { color: colors.inkMuted }]}>
      No {what} logged in the last {rangeDays} days. Your chart appears here after the first entry.
    </Text>
  );

  const weight = (
    <Reveal>
      <View style={styles.hero}>
        <Text>
          <AnimatedNumber value={currentWeight} style={type.numberHero} format={(n) => String(round1(n))} />
          <Text style={type.small}> kg</Text>
        </Text>
        <Button label="Log weight" icon="add" size="sm" onPress={openWeight} />
      </View>
      <Text style={[type.heading, { marginTop: space[2] }]} accessibilityRole="header">
        {points.length > 1 ? change(weightDelta, prettyShort(rangePoints[0].key)) : 'No trend to show yet'}
      </Text>
      <Text style={[type.small, { marginTop: 2, marginBottom: space[4] }]}>
        {points.length > 1
          ? verdict(profile.goal, weightDelta) +
            (points.length > rangePoints.length ? ` ${change(delta, `your first weigh-in on ${prettyShort(points[0].key)}`)}.` : '')
          : points.length
            ? `Your first weigh-in was on ${prettyShort(points[0].key)}.`
            : 'This is the weight in your profile.'}
      </Text>
      <Card>
        {points.length > 1 ? (
          <WeightChart points={rangePoints} />
        ) : (
          <EmptyState
            icon="scale-outline"
            title={points.length ? 'One more weigh-in to go' : 'No weigh-ins yet'}
            description="Log your weight once a week, same time of day, for a truer trend."
          />
        )}
      </Card>
      <Text style={[type.small, { marginTop: space[3] }]}>
        A weekly weigh-in is enough. Daily weight swings with water and salt, so compare one week to the next, not one
        day to the next.
      </Text>
    </Reveal>
  );

  const calories = (
    <Section
      title={
        !loggedDays
          ? 'Calories'
          : Math.abs(gap) <= target * 0.1
            ? `On target, averaging ${int(eaten)} kcal`
            : `Averaging ${int(eaten)} kcal, ${int(Math.abs(gap))} ${gap > 0 ? 'over' : 'under'} target`
      }
      sub={
        loggedDays
          ? `Across ${plural(loggedDays, 'logged day')}. ${int(onTargetDays)} landed within 10% of your ${int(target)} kcal target.`
          : undefined
      }
    >
      {loggedDays ? <WeeklyCalories data={rangeData} target={target} /> : nothingLogged('meals')}
    </Section>
  );

  const macros = (
    <Section
      flush={wide}
      title={loggedDays ? `Protein target hit on ${proteinHitDays} of ${plural(loggedDays, 'logged day')}` : 'Macros'}
      sub={
        loggedDays
          ? `Daily average: ${perLogged('protein')} g protein, ${perLogged('carbs')} g carbs, ${perLogged('fat')} g fat.`
          : undefined
      }
    >
      {loggedDays ? (
        <MacroTrendChart
          data={rangeData}
          proteinTarget={profile.proteinTarget}
          carbTarget={profile.carbTarget}
          fatTarget={profile.fatTarget}
        />
      ) : (
        nothingLogged('meals')
      )}
    </Section>
  );

  const water = (
    <Section
      title={waterDays ? `Averaging ${round1(sum('waterMl') / waterDays / 1000)} L of water` : 'Water'}
      sub={
        waterDays
          ? `Across ${plural(waterDays, 'day')} with water logged. Your target is ${profile.waterTargetMl / 1000} L a day.`
          : undefined
      }
    >
      {waterDays ? <MacroTrendChart data={rangeData} waterTarget={profile.waterTargetMl} /> : nothingLogged('water')}
    </Section>
  );

  const activity = (
    <Section
      title={
        totalWorkouts
          ? `${plural(totalWorkouts, 'workout')}, ${plural(totalMinutes, 'minute')} moved`
          : `No workouts in the last ${rangeDays} days`
      }
      sub={`Food logged on ${loggedDays} of ${rangeDays} days.`}
    >
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Food logged on ${loggedDays} of the last ${rangeDays} days`}
        style={styles.days}
      >
        {rangeData.map((d) => (
          <View key={d.key} style={rangeDays === 7 ? styles.weekday : null}>
            <View
              style={[styles.dot, d.kcal > 0 && { backgroundColor: colors.ink }, d.isToday && styles.dotToday]}
            />
            {rangeDays === 7 ? <Text style={type.caption}>{d.label}</Text> : null}
          </View>
        ))}
      </View>
      <Text style={[type.caption, { marginTop: 10 }]}>Filled days have food logged. The ringed one is today.</Text>
      <View style={styles.stats}>
        <Stat value={streak} unit={streak === 1 ? 'day' : 'days'} label="current streak" style={styles.stat} />
        <Stat value={int(totalBurned)} unit="kcal" label="burned" style={styles.stat} />
      </View>
    </Section>
  );

  return (
    <Screen
      title="Progress"
      right={<Button label="Export" icon="share-outline" size="sm" variant="quiet" onPress={handleExport} />}
    >
      <View style={[{ marginBottom: space[6] }, wide && { maxWidth: 420, width: '100%' }]}>
        <Segmented<number> label="Time range" options={RANGES} value={rangeDays} onChange={setRangeDays} />
      </View>
      <Columns
        left={
          <>
            {weight}
            {calories}
          </>
        }
        right={
          <>
            {macros}
            {water}
            {activity}
          </>
        }
      />
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Log today’s weight"
        footer={<Button label="Save weight" onPress={saveWeight} />}
      >
        <View style={styles.weightRow}>
          <IconButton icon="remove" label="Decrease by 0.1 kg" onPress={() => nudge(-0.1)} style={{ marginTop: 4 }} />
          <Field
            label="Today’s weight"
            hideLabel
            value={draft}
            onChangeText={(t) => {
              setDraft(t);
              setError('');
            }}
            onSubmitEditing={saveWeight}
            suffix="kg"
            keyboardType="decimal-pad"
            selectTextOnFocus
            error={error}
            style={{ flex: 1, minWidth: 0 }}
          />
          <IconButton icon="add" label="Increase by 0.1 kg" onPress={() => nudge(0.1)} style={{ marginTop: 4 }} />
        </View>
        <Text style={[type.small, { marginTop: space[3] }]}>Your daily targets update to match.</Text>
      </Sheet>
    </Screen>
  );
}

/** The takeaway is the heading; the chart is the evidence. */
function Section({
  title,
  sub,
  flush,
  children,
}: {
  title: string;
  sub?: string;
  flush?: boolean;
  children: ReactNode;
}) {
  return (
    <View>
      <SectionTitle title={title} style={flush && { marginTop: 0 }} />
      {sub ? <Text style={[type.small, { marginTop: -8, marginBottom: space[3] }]}>{sub}</Text> : null}
      <Card>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  weekday: { flex: 1, alignItems: 'center', gap: 5 },
  dot: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.sunk },
  dotToday: { borderWidth: 3, borderColor: colors.haldi },
  stats: { flexDirection: 'row', gap: space[3], marginTop: space[4] },
  stat: { flexBasis: '40%' },
  weightRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
});
