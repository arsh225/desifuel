import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AIWorkoutInput } from '@/components/AIWorkoutInput';
import { Sheet, useToast } from '@/components/feedback';
import {
  AnimatedNumber,
  Button,
  Card,
  Chip,
  Columns,
  Divider,
  EmptyState,
  Field,
  IconButton,
  Row,
  Screen,
  SectionTitle,
  Stepper,
  useWide,
  type IconName,
} from '@/components/ui';
import { burnFor, EXERCISE_CATEGORIES, EXERCISES } from '@/data/exercises';
import { round1 } from '@/format';
import { Press, Reveal } from '@/motion';
import { dateKey, totals, useExerciseName, useStore } from '@/store';
import { colors, space, type } from '@/theme';
import type { Exercise, LoggedWorkout } from '@/types';

const CATEGORY_ICON: Record<Exercise['category'], IconName> = {
  'Yoga & Pranayam': 'leaf-outline',
  Cardio: 'heart-outline',
  Strength: 'barbell-outline',
  Sports: 'football-outline',
  'Home Workouts': 'home-outline',
};

const MINUTES = [15, 30, 45, 60];
const STEP = 5;
const MAX_MINUTES = 240;

export default function ExerciseScreen() {
  const wide = useWide();
  const toast = useToast();
  const { profile, getDay, logWorkout, removeWorkout } = useStore();
  const nameOf = useExerciseName();
  const today = dateKey();
  const day = getDay(today);
  const burned = totals(day).burned;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Exercise['category'] | 'All'>('All');
  // Kept after closing so the sheet does not empty while it slides away.
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(30);

  if (!profile) return null;

  const burn = (e: Exercise, min: number) => burnFor(e.met, profile.weightKg, min);
  const totalMinutes = Math.round(day.workouts.reduce((s, w) => s + w.minutes, 0));
  const q = query.trim().toLowerCase();
  const groups = EXERCISE_CATEGORIES.filter((c) => category === 'All' || c === category)
    .map((name) => ({
      name,
      items: EXERCISES.filter(
        (e) => e.category === name && [e.name, e.hindi, e.category].some((s) => s.toLowerCase().includes(q))
      ),
    }))
    .filter((g) => g.items.length);

  const pick = (e: Exercise) => {
    setSelected(e);
    setMinutes(30);
    setOpen(true);
    Haptics.selectionAsync().catch(() => {});
  };

  const log = () => {
    if (!selected) return;
    logWorkout(today, selected.id, minutes);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setOpen(false);
    toast(`${nameOf(selected.id, selected.name)} logged, ${burn(selected, minutes)} kcal`);
  };

  const remove = (w: LoggedWorkout) => {
    removeWorkout(today, w.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toast(`${nameOf(w.exerciseId, w.name)} removed`);
  };

  const summary = (
    <Reveal>
      <View style={styles.hero}>
        <Text>
          <AnimatedNumber value={burned} style={type.numberHero} />
          <Text style={type.small}> kcal burned</Text>
        </Text>
        <Text>
          <AnimatedNumber value={totalMinutes} style={type.numberLg} />
          <Text style={type.small}> min</Text>
        </Text>
      </View>
      <Text style={[type.small, { marginTop: 6 }]}>
        {burned > 0
          ? 'Added to what you can eat today.'
          : 'Even a 15-minute walk counts. What you burn is added to what you can eat.'}
      </Text>
    </Reveal>
  );

  const workouts = (
    <Reveal index={1}>
      <SectionTitle title="Today’s workouts" />
      <Card style={{ paddingVertical: 6 }}>
        {day.workouts.length ? (
          day.workouts.map((w, i) => (
            <View key={w.id}>
              {i ? <Divider /> : null}
              <Row
                title={nameOf(w.exerciseId, w.name)}
                subtitle={`${round1(w.minutes)} min`}
                trailing={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: -10 }}>
                    <Text style={type.numberMd}>
                      {w.kcalBurned}
                      <Text style={type.small}> kcal</Text>
                    </Text>
                    <IconButton icon="close" label={`Remove ${nameOf(w.exerciseId, w.name)}`} tone="bare" onPress={() => remove(w)} />
                  </View>
                }
              />
            </View>
          ))
        ) : (
          <EmptyState icon="walk-outline" title="No workouts yet" description="Pick one from the list to log it." />
        )}
      </Card>
    </Reveal>
  );

  const library = (
    <Reveal index={2}>
      <SectionTitle title="Log a workout" style={wide && { marginTop: 0 }} />
      <Field
        label="Search workouts"
        hideLabel
        icon="search"
        placeholder="Yoga, cricket, running"
        value={query}
        onChangeText={setQuery}
        onClear={() => setQuery('')}
        autoCorrect={false}
        returnKeyType="search"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={[styles.chips, !wide && { marginHorizontal: -space[5] }]}
        contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingHorizontal: wide ? 0 : space[5] }}
      >
        <Chip label="All" active={category === 'All'} onPress={() => setCategory('All')} />
        {EXERCISE_CATEGORIES.map((c) => (
          <Chip key={c} label={c} icon={CATEGORY_ICON[c]} active={category === c} onPress={() => setCategory(c)} />
        ))}
      </ScrollView>
      {groups.length ? (
        <>
          <Text style={[type.small, { marginTop: 10 }]}>Calories are for 30 minutes at your weight.</Text>
          {groups.map((g) => (
            <View key={g.name} style={{ marginTop: space[5] }}>
              <Text style={[type.subheading, { marginBottom: 8 }]} accessibilityRole="header">
                {g.name}
              </Text>
              <Card style={{ paddingVertical: 4 }}>
                {g.items.map((e, i) => (
                  <View key={e.id}>
                    {i ? <Divider /> : null}
                    <ExerciseRow name={nameOf(e.id, e.name)} kcal={burn(e, 30)} onPress={() => pick(e)} />
                  </View>
                ))}
              </Card>
            </View>
          ))}
        </>
      ) : (
        <EmptyState
          icon="search"
          title="No workouts found"
          description={`Nothing matches “${query.trim()}”${category === 'All' ? '' : ` in ${category}`}.`}
          action={
            <Button
              label="Show all workouts"
              size="sm"
              variant="quiet"
              onPress={() => {
                setQuery('');
                setCategory('All');
              }}
            />
          }
        />
      )}
    </Reveal>
  );

  return (
    <Screen title="Move" subtitle="Burns are estimates based on your weight.">
      <Columns
        left={
          <>
            {summary}
            {workouts}
            <SectionTitle title="Workout plan" />
            <AIWorkoutInput compact />
          </>
        }
        right={library}
      />
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={selected ? nameOf(selected.id, selected.name) : ''}
        footer={<Button label={`Log ${minutes} min`} onPress={log} />}
      >
        {selected ? (
          <>
            <Text style={{ marginBottom: space[5] }}>
              <AnimatedNumber value={burn(selected, minutes)} style={type.numberHero} />
              <Text style={type.small}> kcal, estimated</Text>
            </Text>
            <Stepper
              label="duration"
              value={`${minutes} min`}
              onDecrease={() => setMinutes((m) => Math.max(STEP, m - STEP))}
              onIncrease={() => setMinutes((m) => Math.min(MAX_MINUTES, m + STEP))}
              canDecrease={minutes > STEP}
              canIncrease={minutes < MAX_MINUTES}
            />
            <View style={styles.quick}>
              {MINUTES.map((m) => (
                <Chip key={m} label={`${m} min`} active={minutes === m} onPress={() => setMinutes(m)} />
              ))}
            </View>
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

/** Name on the left, burn on the right. */
function ExerciseRow({ name, kcal, onPress }: { name: string; kcal: number; onPress: () => void }) {
  return (
    <Press
      onPress={onPress}
      scaleTo={0.985}
      accessibilityLabel={`Log ${name}, about ${kcal} calories in 30 minutes`}
      style={styles.row}
    >
      <Text style={[type.subheading, { flex: 1, minWidth: 0 }]}>{name}</Text>
      <Text style={type.numberMd}>
        {kcal}
        <Text style={type.small}> kcal</Text>
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: 16 },
  chips: { marginTop: space[3], flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, paddingVertical: 12 },
  quick: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    padding: 8,
    borderRadius: 28,
    backgroundColor: colors.bg,
  },
});
