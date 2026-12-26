import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { round1, weekdayShort } from '@/format';
import { useAIWorkout, useAIWorkoutInput } from '@/hooks/useAIWorkout';
import { getDefaultConstraints } from '@/lib/ai-workout';
import { Press, Reveal } from '@/motion';
import { dateKey, shiftKey, useExerciseName, useStore } from '@/store';
import { colors, radius, space, type } from '@/theme';
import {
  DailyFeedback,
  DailyWorkout,
  EquipmentLevel,
  PlannedExercise,
  WorkoutConstraints,
  WorkoutFocus,
  WorkoutPlan,
  WorkoutPreference,
} from '@/types';
import { Sheet, useToast } from './feedback';
import { Button, Card, Chip, Divider, Meter, Notice, Row, Segmented, Skeleton, Stat, Switch, type IconName } from './ui';

const FOCUS: { value: WorkoutFocus; label: string; icon: IconName; hint: string }[] = [
  { value: 'mixed', label: 'Balanced', icon: 'swap-horizontal', hint: 'Strength, cardio and mobility in turn' },
  { value: 'strength', label: 'Strength', icon: 'barbell', hint: 'Build muscle and power' },
  { value: 'cardio', label: 'Cardio', icon: 'heart', hint: 'Fat loss and stamina' },
  { value: 'mobility', label: 'Mobility', icon: 'leaf', hint: 'Flexibility and recovery' },
];

const EQUIPMENT: { value: EquipmentLevel; label: string; hint: string }[] = [
  { value: 'none', label: 'None', hint: 'Bodyweight only' },
  { value: 'basic', label: 'Basic', hint: 'Bands, rope, dumbbells' },
  { value: 'full', label: 'Full gym', hint: 'Machines, barbells, racks' },
];

const PREFERENCES: { value: WorkoutPreference; label: string; icon: IconName }[] = [
  { value: 'yoga', label: 'Yoga', icon: 'leaf' },
  { value: 'bodyweight', label: 'Bodyweight', icon: 'person' },
  { value: 'weights', label: 'Weights', icon: 'barbell' },
  { value: 'hiit', label: 'HIIT', icon: 'flash' },
  { value: 'running', label: 'Running', icon: 'footsteps' },
  { value: 'cycling', label: 'Cycling', icon: 'bicycle' },
  { value: 'sports', label: 'Sports', icon: 'football' },
  { value: 'dance', label: 'Dance', icon: 'musical-notes' },
  { value: 'walking', label: 'Walking', icon: 'walk' },
];

/** The body areas the planner knows how to work around. */
const INJURIES = ['knee', 'back', 'shoulder', 'wrist', 'ankle'];

const DEFAULT_FEEDBACK: DailyFeedback = { energy: 3, soreness: 3, enjoyment: 3, timePressure: false };

const focusLabel = (f?: WorkoutFocus) => FOCUS.find((o) => o.value === f)?.label ?? 'Balanced';
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const toggled = <T,>(list: T[] = [], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Minutes written to the diary for a planned exercise. */
const loggedMinutes = (ex: PlannedExercise) => ex.durationMinutes || Math.round(ex.sets * (1 + ex.restSeconds / 60));

/** What one set is: "12", "45 s" or "25 min". */
const perSet = (ex: PlannedExercise) =>
  ex.reps
    ? { value: `${ex.reps}`, unit: 'reps' }
    : !ex.durationMinutes
      ? { value: '', unit: 'sets' }
      : ex.durationMinutes < 1
        ? { value: `${Math.round(ex.durationMinutes * 60)}`, unit: 'sec' }
        : { value: `${round1(ex.durationMinutes)}`, unit: 'min' };

const setsLabel = (ex: PlannedExercise) => (perSet(ex).value ? `${ex.sets} × ${perSet(ex).value}` : `${ex.sets}`);

const daySummary = (d: DailyWorkout['day']) =>
  `${d.exercises.length} exercises, ${Math.round(d.totalMinutes)} min, about ${d.estimatedBurn} kcal`;

const startKey = (plan: WorkoutPlan) => dateKey(new Date(plan.createdAt));

/** The planner names days from Monday whatever day you start, so weekdays come from the start date. */
const planWeekday = (plan: WorkoutPlan, dayIndex: number) =>
  weekdayShort(shiftKey(startKey(plan), dayIndex));

/** Week and day (both from 0) that today falls on, counted in local days exactly as getTodaysWorkout does. */
const planPosition = (plan: WorkoutPlan) => {
  const today = dateKey();
  const days = Math.max(0, Math.floor((Date.parse(today) - Date.parse(startKey(plan))) / 864e5));
  return { week: Math.floor(days / 7), day: days % 7 };
};

type ViewName = 'build' | 'plan' | 'today' | 'feedback' | 'clear';

export function AIWorkoutInput({
  onPlanGenerated,
  compact = false,
}: {
  onPlanGenerated?: (plan: WorkoutPlan) => void;
  compact?: boolean;
}) {
  const { plan, todaysWorkout, generating, progressing, error, generatePlan, progressPlan, refreshTodaysWorkout, clearPlan } =
    useAIWorkout();
  const { constraints, setConstraints, reset, profile } = useAIWorkoutInput();
  const { getDay, logWorkout, removeWorkout } = useStore();
  const toast = useToast();

  const [view, setView] = useState<ViewName>('plan');
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(DEFAULT_FEEDBACK);
  const [ratedOn, setRatedOn] = useState('');

  // The hook's actions resolve without a value, so report the outcome when the new plan arrives.
  const pending = useRef<'build' | 'progress' | null>(null);
  useEffect(() => {
    if (!plan || !pending.current) return;
    if (pending.current === 'build') onPlanGenerated?.(plan);
    else toast(`Week ${plan.weeks.length} added to your plan`);
    pending.current = null;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [plan, onPlanGenerated, toast]);

  if (!profile) return null;

  const today = dateKey();
  const logged = getDay(today).workouts;
  const exercises = todaysWorkout?.day.exercises ?? [];
  const isDone = (ex: PlannedExercise) => logged.some((w) => w.exerciseId === ex.exerciseId);
  const left = exercises.filter((ex) => !isDone(ex));
  const doneCount = exercises.length - left.length;
  const rated = ratedOn === today;

  const show = (v: ViewName) => {
    if (v === 'today') refreshTodaysWorkout();
    setView(v);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    if (!compact) setView('plan');
  };

  const build = async () => {
    pending.current = 'build';
    show('plan');
    await generatePlan(constraints);
  };
  const change = () => {
    if (plan) setConstraints(plan.constraints);
    show('build');
  };
  const clear = () => {
    clearPlan();
    reset();
    close();
    toast('Workout plan deleted');
  };

  const toggle = (ex: PlannedExercise) => {
    const entry = logged.findLast((w) => w.exerciseId === ex.exerciseId);
    if (entry) removeWorkout(today, entry.id);
    else logWorkout(today, ex.exerciseId, loggedMinutes(ex));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  };
  const finish = (rest: PlannedExercise[]) => {
    rest.forEach((ex) => logWorkout(today, ex.exerciseId, loggedMinutes(ex)));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    show('feedback');
  };
  const submitFeedback = async () => {
    pending.current = 'progress';
    await progressPlan([feedback]);
    setRatedOn(today);
    setFeedback(DEFAULT_FEEDBACK);
    close();
  };

  // Fall back when the requested view has nothing to show.
  const current: ViewName =
    !plan && !generating ? 'build' : view === 'today' && !todaysWorkout ? 'plan' : view;

  let title: string;
  let body: ReactNode;
  let footer: ReactNode = null;
  if (generating) {
    title = 'Building your plan';
    body = <PlanSkeleton />;
  } else if (current === 'build' || !plan) {
    title = 'Build a workout plan';
    body = <PlanForm value={{ ...getDefaultConstraints(profile), ...constraints }} onChange={setConstraints} />;
    footer = <Button label="Build my plan" onPress={build} />;
  } else if (current === 'today' && todaysWorkout) {
    title = `Today: ${focusLabel(todaysWorkout.day.focus).toLowerCase()}`;
    body = <Session workout={todaysWorkout} isDone={isDone} doneCount={doneCount} onToggle={toggle} />;
    footer = rated ? (
      <Button label="Close" variant="quiet" onPress={close} />
    ) : (
      <View style={{ gap: 10 }}>
        <Button
          label={!left.length ? 'Finish workout' : doneCount ? `Log other ${left.length} and finish` : 'Log all and finish'}
          onPress={() => finish(left)}
        />
        {doneCount && left.length ? (
          <Button label={`Finish with ${doneCount} done`} variant="quiet" onPress={() => finish([])} />
        ) : null}
      </View>
    );
  } else if (current === 'feedback') {
    title = 'How did it feel?';
    body = <FeedbackForm value={feedback} onChange={setFeedback} />;
    footer = <Button label="Save feedback" onPress={submitFeedback} loading={progressing} />;
  } else if (current === 'clear') {
    title = 'Delete this plan?';
    body = (
      <Text style={[type.body, { color: colors.inkMuted }]}>
        All {plan.weeks.length} weeks are removed. Workouts you have already logged stay in your diary.
      </Text>
    );
    footer = (
      <View style={{ gap: 10 }}>
        <Button label="Delete plan" variant="danger" onPress={clear} />
        <Button label="Keep plan" variant="quiet" onPress={() => show('plan')} />
      </View>
    );
  } else {
    title = `${focusLabel(plan.constraints.focus)} plan`;
    body = <PlanView key={plan.id} plan={plan} onChange={change} onClear={() => show('clear')} />;
    footer = todaysWorkout ? <Button label="Open today’s workout" onPress={() => show('today')} /> : null;
  }
  const problem = error ? (
    <View style={{ marginBottom: space[4] }}>
      <Notice>{error}</Notice>
    </View>
  ) : null;

  if (!compact)
    return (
      <Card>
        <Text style={[type.heading, { marginBottom: space[4] }]} accessibilityRole="header">
          {title}
        </Text>
        {problem}
        {body}
        {footer ? <View style={{ marginTop: space[5] }}>{footer}</View> : null}
      </Card>
    );

  return (
    <>
      <Card>
        {open ? null : problem}
        {plan ? (
          <PlanCard
            plan={plan}
            workout={todaysWorkout}
            doneCount={doneCount}
            rated={rated}
            onToday={() => show('today')}
            onPlan={() => show('plan')}
            onRebuild={change}
          />
        ) : (
          <>
            <Text style={type.heading}>Get a 4-week plan</Text>
            <Text style={[type.small, { marginTop: 4, marginBottom: space[4] }]}>
              Built around your goal, the days you have and the equipment you own.
            </Text>
            <Button label="Plan my workouts" icon="calendar-outline" variant={compact ? 'quiet' : 'primary'} onPress={() => show('build')} />
          </>
        )}
      </Card>
      <Sheet visible={open} onClose={close} title={title} footer={footer}>
        {problem}
        {body}
      </Sheet>
    </>
  );
}

/** Compact summary: where you are in the week and the one thing to do next. */
function PlanCard({
  plan,
  workout,
  doneCount,
  rated,
  onToday,
  onPlan,
  onRebuild,
}: {
  plan: WorkoutPlan;
  workout: DailyWorkout | null;
  doneCount: number;
  rated: boolean;
  onToday: () => void;
  onPlan: () => void;
  onRebuild: () => void;
}) {
  const at = planPosition(plan);
  const over = at.week >= plan.weeks.length;
  const total = workout?.day.exercises.length ?? 0;
  const heading = workout ? `Today: ${focusLabel(workout.day.focus).toLowerCase()}` : over ? 'Plan finished' : 'Rest day';
  const detail = workout
    ? daySummary(workout.day)
    : over
      ? `You reached the end of all ${plan.weeks.length} weeks.`
      : 'No session planned today.';
  return (
    <>
      <Text style={type.heading}>{heading}</Text>
      <Text style={[type.small, { marginTop: 2 }]}>{detail}</Text>
      {over ? null : (
        <View
          style={styles.week}
          accessible
          accessibilityLabel={`Week ${at.week + 1} of ${plan.weeks.length}, ${plan.constraints.daysPerWeek} training days`}
        >
          {Array.from({ length: 7 }, (_, i) => {
            const now = i === at.day;
            const trains = i < plan.constraints.daysPerWeek;
            return (
              <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <Text numberOfLines={1} style={[type.caption, now && { color: colors.ink }]}>
                  {planWeekday(plan, i)}
                </Text>
                <View style={[styles.dot, trains && { backgroundColor: colors.lineStrong }, now && styles.dotNow]} />
              </View>
            );
          })}
        </View>
      )}
      {doneCount ? (
        <View style={{ marginTop: space[4], gap: 6 }}>
          <Text style={type.smallStrong}>
            {doneCount} of {total} exercises done
          </Text>
          <Meter value={doneCount} max={total} label="Exercises done today" />
        </View>
      ) : null}
      <View style={{ gap: 10, marginTop: space[4] }}>
        {workout && !rated ? (
          <Button label={doneCount ? 'Continue workout' : 'Start workout'} onPress={onToday} />
        ) : over ? (
          <Button label="Build a new plan" onPress={onRebuild} />
        ) : null}
        <Button label="See full plan" variant="quiet" onPress={onPlan} />
      </View>
    </>
  );
}

function Group({ label, hint, children, wrap }: { label: string; hint?: string; children: ReactNode; wrap?: boolean }) {
  return (
    <View style={{ marginBottom: space[6] }}>
      <Text style={[type.subheading, { marginBottom: 10 }]}>{label}</Text>
      {/* Chips are white, so they sit on a steel tray to stay visible on a white surface */}
      {wrap ? <View style={styles.tray}>{children}</View> : children}
      {hint ? <Text style={[type.small, { marginTop: 8 }]}>{hint}</Text> : null}
    </View>
  );
}

function PlanForm({
  value,
  onChange,
}: {
  value: WorkoutConstraints;
  onChange: (patch: Partial<WorkoutConstraints>) => void;
}) {
  // The profile default can fall between the standard lengths, so it joins the list.
  const minutes = [...new Set([20, 30, 40, 45, 50, 60, value.minutesPerSession])].sort((a, b) => a - b);
  return (
    <>
      <Group label="Focus" hint={FOCUS.find((f) => f.value === value.focus)?.hint} wrap>
        {FOCUS.map((f) => (
          <Chip
            key={f.value}
            label={f.label}
            icon={f.icon}
            active={f.value === value.focus}
            onPress={() => onChange({ focus: f.value })}
          />
        ))}
      </Group>
      <Group label="Days a week">
        <Segmented
          label="Days a week"
          options={[2, 3, 4, 5, 6].map((d) => ({ value: d, label: `${d}` }))}
          value={value.daysPerWeek}
          onChange={(daysPerWeek) => onChange({ daysPerWeek })}
        />
      </Group>
      <Group label="Minutes a session">
        <Segmented
          label="Minutes a session"
          options={minutes.map((m) => ({ value: m, label: `${m}` }))}
          value={value.minutesPerSession}
          onChange={(minutesPerSession) => onChange({ minutesPerSession })}
        />
      </Group>
      <Group label="Equipment" hint={EQUIPMENT.find((e) => e.value === value.equipment)?.hint} wrap>
        {EQUIPMENT.map((e) => (
          <Chip
            key={e.value}
            label={e.label}
            active={e.value === value.equipment}
            onPress={() => onChange({ equipment: e.value })}
          />
        ))}
      </Group>
      <Group label="What you enjoy" hint="Pick any. These are favoured, not guaranteed." wrap>
        {PREFERENCES.map((p) => (
          <Chip
            key={p.value}
            label={p.label}
            icon={p.icon}
            active={value.preferences.includes(p.value)}
            onPress={() => onChange({ preferences: toggled(value.preferences, p.value) })}
          />
        ))}
      </Group>
      <Group label="Anything to protect" hint="Exercises known to load these areas are left out." wrap>
        {INJURIES.map((i) => (
          <Chip
            key={i}
            label={capital(i)}
            active={value.injuries?.includes(i)}
            onPress={() => onChange({ injuries: toggled(value.injuries, i) })}
          />
        ))}
      </Group>
    </>
  );
}

function PlanSkeleton() {
  return (
    <View style={{ gap: 14 }} accessible accessibilityLabel="Building your plan">
      <Skeleton width="60%" height={20} />
      <Skeleton height={40} />
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} height={60} />
      ))}
    </View>
  );
}

function PlanView({ plan, onChange, onClear }: { plan: WorkoutPlan; onChange: () => void; onClear: () => void }) {
  const at = planPosition(plan);
  const [index, setIndex] = useState(Math.min(at.week, plan.weeks.length - 1));
  const week = plan.weeks[index];
  const c = plan.constraints;
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Stat value={plan.weeks.length} label="weeks" />
        <Stat value={c.daysPerWeek} label="days a week" />
        <Stat value={c.minutesPerSession} unit="min" label="a session" />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.weekPicker}
        contentContainerStyle={{ gap: 6, padding: 6 }}
      >
        {plan.weeks.map((w, i) => (
          <Chip key={w.weekNumber} label={`Week ${w.weekNumber}`} active={i === index} onPress={() => setIndex(i)} />
        ))}
      </ScrollView>
      {week.deload ? <Text style={[type.smallStrong, { marginTop: space[4] }]}>Deload week</Text> : null}
      {week.progressionNotes.slice(0, 2).map((note) => (
        <Text key={note} style={[type.small, { marginTop: 6 }]}>
          {note}
        </Text>
      ))}
      <Reveal key={index}>
        {week.days.map((day, i) => (
          <View key={day.day} style={{ marginTop: space[6] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={[type.heading, { flexShrink: 1 }]} accessibilityRole="header">
                {planWeekday(plan, i)}, {focusLabel(day.focus).toLowerCase()}
              </Text>
              {index === at.week && i === at.day ? <Text style={styles.todayTag}>Today</Text> : null}
            </View>
            <Text style={[type.small, { marginTop: 2, marginBottom: 6 }]}>{daySummary(day)}</Text>
            {day.exercises.map((ex, n) => (
              <View key={ex.exerciseId}>
                {n ? <Divider /> : null}
                <View style={styles.exercise}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Name ex={ex} />
                  </View>
                  <Text style={type.numberMd}>
                    {setsLabel(ex)}
                    <Text style={type.small}> {perSet(ex).unit}</Text>
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ))}
      </Reveal>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: space[8] }}>
        <Button label="Change plan" size="sm" variant="quiet" onPress={onChange} style={styles.half} />
        <Button label="Delete plan" size="sm" variant="quiet" onPress={onClear} style={styles.half} />
      </View>
    </>
  );
}

function Name({ ex }: { ex: PlannedExercise }) {
  return <Text style={[type.subheading, { flexShrink: 1 }]}>{useExerciseName()(ex.exerciseId, ex.name)}</Text>;
}

/** Today's session. The whole row ticks an exercise off, so it works with tired hands. */
function Session({
  workout,
  isDone,
  doneCount,
  onToggle,
}: {
  workout: DailyWorkout;
  isDone: (ex: PlannedExercise) => boolean;
  doneCount: number;
  onToggle: (ex: PlannedExercise) => void;
}) {
  const { day } = workout;
  const nameOf = useExerciseName();
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 14 }}>
        <Stat value={`${doneCount}/${day.exercises.length}`} label="done" />
        <Stat value={Math.round(day.totalMinutes)} unit="min" label="planned" />
        <Stat value={day.estimatedBurn} unit="kcal" label="estimated" />
      </View>
      <Meter value={doneCount} max={day.exercises.length} label="Exercises done" />
      <Text style={[type.small, { marginTop: 12, marginBottom: 4 }]}>Tap an exercise when you finish it to log it.</Text>
      {day.exercises.map((ex, i) => {
        const done = isDone(ex);
        const per = perSet(ex);
        return (
          <View key={ex.exerciseId}>
            {i ? <Divider /> : null}
            <Press
              onPress={() => onToggle(ex)}
              scaleTo={0.985}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              accessibilityLabel={`${nameOf(ex.exerciseId, ex.name)}, ${ex.sets} sets${per.value ? ` of ${per.value} ${per.unit}` : ''}`}
              style={[styles.exercise, { paddingVertical: 16 }]}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Name ex={ex} />
                <Text style={[type.numberLg, { marginTop: 6 }, done && { color: colors.inkSubtle }]}>
                  {setsLabel(ex)}
                  <Text style={type.small}> {per.unit}</Text>
                </Text>
                <Text style={[type.small, { marginTop: 2 }]}>
                  Rest {ex.restSeconds} s{ex.rpe ? `, effort ${ex.rpe} of 10` : ''}
                </Text>
              </View>
              <View style={[styles.tick, done && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
                <Ionicons name="checkmark" size={28} color={done ? colors.haldi : colors.lineStrong} />
              </View>
            </Press>
          </View>
        );
      })}
    </>
  );
}

type Score = DailyFeedback['energy'];

// The planner eases off on low scores and adds work on high ones, so 5 is always the good end.
const SCALES: { key: 'energy' | 'soreness' | 'enjoyment'; label: string; low: string; high: string }[] = [
  { key: 'energy', label: 'Energy', low: 'Drained', high: 'Full of energy' },
  { key: 'soreness', label: 'Soreness', low: 'Very sore', high: 'Not sore' },
  { key: 'enjoyment', label: 'Enjoyment', low: 'Disliked it', high: 'Loved it' },
];

function FeedbackForm({ value, onChange }: { value: DailyFeedback; onChange: (v: DailyFeedback) => void }) {
  return (
    <>
      <Text style={[type.small, { marginBottom: space[5] }]}>Your answers set how hard the next week added to your plan is.</Text>
      {SCALES.map((s) => (
        <View key={s.key} style={{ marginBottom: space[5] }}>
          <Text style={[type.subheading, { marginBottom: 8 }]}>{s.label}</Text>
          <Segmented
            label={`${s.label}, 1 is ${s.low.toLowerCase()}, 5 is ${s.high.toLowerCase()}`}
            options={([1, 2, 3, 4, 5] as Score[]).map((n) => ({ value: n, label: `${n}` }))}
            value={value[s.key]}
            onChange={(n) => onChange({ ...value, [s.key]: n })}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5, paddingHorizontal: 8 }}>
            <Text style={type.caption}>{s.low}</Text>
            <Text style={type.caption}>{s.high}</Text>
          </View>
        </View>
      ))}
      <Row
        title="Felt rushed for time"
        trailing={
          <Switch
            label="Felt rushed for time"
            value={value.timePressure}
            onValueChange={(timePressure) => onChange({ ...value, timePressure })}
          />
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', marginTop: space[4] },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.line },
  dotNow: { width: 22, backgroundColor: colors.ink },
  tray: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.bg,
  },
  weekPicker: { marginTop: space[5], borderRadius: radius.pill, backgroundColor: colors.bg, flexGrow: 0 },
  todayTag: {
    ...type.caption,
    color: colors.onInk,
    backgroundColor: colors.ink,
    borderRadius: 10,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 10 },
  tick: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  half: { flex: 1, paddingHorizontal: 8 },
});

export default AIWorkoutInput;
