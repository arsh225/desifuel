import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Confirm, Sheet, useToast } from '@/components/feedback';
import {
  Button,
  Card,
  Columns,
  Divider,
  Field,
  Notice,
  OptionCard,
  Row,
  Screen,
  SectionTitle,
  Segmented,
  Stat,
  Stepper,
  Switch,
  useWide,
  type IconName,
} from '@/components/ui';
import { bmiLabel, round1 } from '@/format';
import { remindersSupported, useNotifications } from '@/hooks/useNotifications';
import { computeTargets, useStore } from '@/store';
import { colors, fonts, space, type } from '@/theme';
import { ActivityLevel, DietPref, ExerciseLanguage, Goal, Profile, Sex } from '@/types';

interface Option<T> {
  key: T;
  title: string;
  description?: string;
  icon: IconName;
}

const SEX: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];
const ACTIVITY: Option<ActivityLevel>[] = [
  { key: 'sedentary', title: 'Sedentary', description: 'Desk job, little exercise', icon: 'cafe-outline' },
  { key: 'light', title: 'Light', description: '1 to 3 workouts a week', icon: 'walk-outline' },
  { key: 'moderate', title: 'Moderate', description: '3 to 5 workouts a week', icon: 'bicycle-outline' },
  { key: 'active', title: 'Active', description: '6 to 7 workouts a week', icon: 'barbell-outline' },
  { key: 'athlete', title: 'Athlete', description: 'Training most days', icon: 'trophy-outline' },
];
const GOAL: Option<Goal>[] = [
  { key: 'lose', title: 'Lose fat', description: 'A steady deficit, no crash diets', icon: 'trending-down' },
  { key: 'maintain', title: 'Maintain', description: 'Keep your weight, build better habits', icon: 'swap-horizontal' },
  { key: 'gain', title: 'Gain muscle', description: 'A small surplus with high protein', icon: 'trending-up' },
];
const DIET: Option<DietPref>[] = [
  { key: 'veg', title: 'Vegetarian', icon: 'leaf-outline' },
  { key: 'eggetarian', title: 'Eggetarian', icon: 'egg-outline' },
  { key: 'nonveg', title: 'Non-veg', icon: 'restaurant-outline' },
  { key: 'vegan', title: 'Vegan', icon: 'nutrition-outline' },
];
const LANGUAGE: Option<ExerciseLanguage>[] = [
  { key: 'en', title: 'English', description: 'Running, Cycling, Plank', icon: 'language-outline' },
  { key: 'hi', title: 'हिन्दी', description: 'दौड़, साइकिलिंग, कोर', icon: 'language-outline' },
];
const MEAL_TIMES = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'snack', label: 'Snack' },
  { key: 'dinner', label: 'Dinner' },
] as const;

const LIMITS = { age: [12, 90], height: [120, 230], weight: [30, 220] } as const;
type Measure = keyof typeof LIMITS;

const titleOf = <T,>(options: Option<T>[], key: T) => options.find((o) => o.key === key)?.title ?? '';
const bmiOf = (kg: number, cm: number) => kg / Math.pow(cm / 100, 2);
const success = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

type SheetName = 'body' | 'goal' | 'activity' | 'diet' | 'language' | 'reset';

export default function ProfileScreen() {
  const { profile, updateProfile, resetAll } = useStore();
  const toast = useToast();
  const wide = useWide();
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const close = () => setSheet(null);

  if (!profile) return null;

  const save = (patch: Partial<Profile>, what: string) => {
    updateProfile(patch);
    close();
    success();
    const kcal = computeTargets({ ...profile, ...patch }).calorieTarget;
    toast(
      kcal === profile.calorieTarget
        ? `${what} saved`
        : `${what} saved. New target ${kcal.toLocaleString('en-IN')} kcal`
    );
  };

  const language = profile.exerciseNames ?? 'en';
  const bmi = bmiOf(profile.weightKg, profile.heightCm);
  const chevron = <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />;

  const plan = (
    <>
      <SectionTitle title="Your daily targets" style={{ marginTop: 0 }} />
      <Card>
        <Text>
          <Text style={type.numberLg}>{profile.calorieTarget.toLocaleString('en-IN')}</Text>
          <Text style={type.small}> kcal a day</Text>
        </Text>
        <View style={styles.targets}>
          <Target color={colors.protein} value={profile.proteinTarget} unit="g" label="protein" />
          <Target color={colors.carbs} value={profile.carbTarget} unit="g" label="carbs" />
          <Target color={colors.fat} value={profile.fatTarget} unit="g" label="fat" />
          <Target color={colors.water} value={profile.waterTargetMl / 1000} unit="L" label="water" />
        </View>
      </Card>
      <Text style={[type.small, { marginTop: space[3] }]}>
        Worked out from the details below with the Mifflin-St Jeor formula. Change one and these update.
      </Text>
    </>
  );

  const details = (
    <>
      <SectionTitle title="Your details" />
      <Card style={{ paddingVertical: 6 }}>
        <Row
          title="Body"
          subtitle={`${profile.age} years, ${profile.sex}, ${round1(profile.heightCm)} cm, ${round1(profile.weightKg)} kg`}
          accessibilityLabel="Edit name and body details"
          trailing={chevron}
          onPress={() => setSheet('body')}
        />
        <Divider />
        <Row
          title="Goal"
          subtitle={titleOf(GOAL, profile.goal)}
          accessibilityLabel={`Goal, ${titleOf(GOAL, profile.goal)}. Change`}
          trailing={chevron}
          onPress={() => setSheet('goal')}
        />
        <Divider />
        <Row
          title="Activity"
          subtitle={titleOf(ACTIVITY, profile.activity)}
          accessibilityLabel={`Activity, ${titleOf(ACTIVITY, profile.activity)}. Change`}
          trailing={chevron}
          onPress={() => setSheet('activity')}
        />
        <Divider />
        <Row
          title="Food preference"
          subtitle={titleOf(DIET, profile.diet)}
          accessibilityLabel={`Food preference, ${titleOf(DIET, profile.diet)}. Change`}
          trailing={chevron}
          onPress={() => setSheet('diet')}
        />
        <Divider />
        <Row
          title="Exercise names"
          subtitle={titleOf(LANGUAGE, language)}
          accessibilityLabel={`Exercise names, ${titleOf(LANGUAGE, language)}. Change`}
          trailing={chevron}
          onPress={() => setSheet('language')}
        />
        <Divider />
        <Row
          title="Body mass index"
          subtitle={bmiLabel(bmi).text}
          trailing={<Text style={type.numberMd}>{bmi.toFixed(1)}</Text>}
        />
      </Card>
    </>
  );

  const about = (
    <>
      <SectionTitle title="About the numbers" />
      <Text style={[type.small, { maxWidth: 560 }]}>
        Food values are approximate per 100 g, based on common Indian nutrition references. Burn estimates use MET
        values and your body weight. DesiFuel is a habit tool, not medical advice. Talk to a doctor before big diet
        changes.
      </Text>
    </>
  );

  const data = (
    <>
      <SectionTitle title="Your data" />
      <Text style={[type.small, { marginTop: -8, marginBottom: space[3] }]}>
        Your profile and logs are stored on this device.
      </Text>
      <Button label="Delete all data" icon="trash-outline" variant="quiet" onPress={() => setSheet('reset')} />
      <Text style={[type.caption, { textAlign: 'center', marginTop: space[6] }]}>
        DesiFuel 1.1. Made for Indian kitchens.
      </Text>
    </>
  );

  return (
    <Screen
      header={
        <View style={styles.identity}>
          <View style={styles.avatar} accessible={false}>
            <Text style={styles.initial}>{(profile.name.trim()[0] ?? 'D').toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={type.title} numberOfLines={2} accessibilityRole="header">
              {profile.name}
            </Text>
            <Text style={type.small}>
              {titleOf(GOAL, profile.goal)}, {titleOf(DIET, profile.diet).toLowerCase()}, {round1(profile.weightKg)} kg
            </Text>
          </View>
        </View>
      }
    >
      <Columns
        left={
          <>
            {plan}
            {details}
            {wide ? about : null}
          </>
        }
        right={
          <>
            <Reminders flush={wide} />
            {wide ? null : about}
            {data}
          </>
        }
      />

      <BodySheet profile={profile} visible={sheet === 'body'} onClose={close} onSave={(p) => save(p, 'Details')} />
      <ChoiceSheet
        title="What is your goal?"
        options={GOAL}
        value={profile.goal}
        visible={sheet === 'goal'}
        onClose={close}
        onPick={(goal) => save({ goal }, 'Goal')}
      />
      <ChoiceSheet
        title="How active are you?"
        options={ACTIVITY}
        value={profile.activity}
        visible={sheet === 'activity'}
        onClose={close}
        onPick={(activity) => save({ activity }, 'Activity')}
      />
      <ChoiceSheet
        title="What do you eat?"
        options={DIET}
        value={profile.diet}
        visible={sheet === 'diet'}
        onClose={close}
        onPick={(diet) => save({ diet }, 'Food preference')}
      />
      <ChoiceSheet
        title="Language for exercise names"
        options={LANGUAGE}
        value={language}
        visible={sheet === 'language'}
        onClose={close}
        onPick={(exerciseNames) => save({ exerciseNames }, 'Language')}
      />
      <Confirm
        visible={sheet === 'reset'}
        title="Delete all data?"
        message="This clears your profile and all logs on this device. It cannot be undone."
        confirmLabel="Delete all data"
        destructive
        onConfirm={resetAll}
        onClose={close}
      />
    </Screen>
  );
}

function Target({ color, ...stat }: { color: string; value: number; unit: string; label: string }) {
  return (
    <View style={styles.target}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Stat {...stat} />
    </View>
  );
}

/** Single choice that saves on tap. */
function ChoiceSheet<T extends string>({
  title,
  options,
  value,
  visible,
  onClose,
  onPick,
}: {
  title: string;
  options: Option<T>[];
  value: T;
  visible: boolean;
  onClose: () => void;
  onPick: (v: T) => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {options.map((o) => (
          <OptionCard
            key={o.key}
            title={o.title}
            description={o.description}
            icon={o.icon}
            selected={o.key === value}
            onPress={() => (o.key === value ? onClose() : onPick(o.key))}
            style={{ backgroundColor: colors.surfaceAlt }}
          />
        ))}
      </View>
    </Sheet>
  );
}

const draftOf = (p: Profile) => ({
  name: p.name,
  age: String(p.age),
  height: String(p.heightCm),
  weight: String(p.weightKg),
  sex: p.sex,
});

function BodySheet({
  profile,
  visible,
  onClose,
  onSave,
}: {
  profile: Profile;
  visible: boolean;
  onClose: () => void;
  onSave: (patch: Partial<Profile>) => void;
}) {
  const [draft, setDraft] = useState(() => draftOf(profile));
  const [wasVisible, setWasVisible] = useState(visible);
  // Start from the saved profile every time the sheet opens (weight may have been logged on Progress).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(draftOf(profile));
  }

  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const errorFor = (k: Measure) => {
    const n = parseFloat(draft[k]);
    const [lo, hi] = LIMITS[k];
    return n >= lo && n <= hi ? undefined : `Enter ${lo} to ${hi}`;
  };
  const errors = { age: errorFor('age'), height: errorFor('height'), weight: errorFor('weight') };
  const invalid = !!(errors.age || errors.height || errors.weight);
  const heightCm = parseFloat(draft.height);
  const weightKg = parseFloat(draft.weight);
  const bmi = bmiOf(weightKg, heightCm);

  const measure = (key: Measure, label: string, suffix: string) => (
    <Field
      label={label}
      value={draft[key]}
      onChangeText={(t) => set({ [key]: t })}
      suffix={suffix}
      keyboardType={key === 'age' ? 'number-pad' : 'decimal-pad'}
      error={errors[key]}
      style={styles.measure}
    />
  );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Name and body"
      footer={
        <Button
          label="Save details"
          disabled={invalid}
          onPress={() =>
            onSave({
              name: draft.name.trim() || 'Friend',
              age: parseInt(draft.age, 10),
              heightCm,
              weightKg,
              sex: draft.sex,
            })
          }
        />
      }
    >
      <View style={{ gap: space[4] }}>
        <Field label="Name" value={draft.name} onChangeText={(name) => set({ name })} placeholder="Your name" />
        <View style={styles.measures}>
          {measure('height', 'Height', 'cm')}
          {measure('weight', 'Weight', 'kg')}
          {measure('age', 'Age', 'years')}
        </View>
        <View>
          <Text style={[type.smallStrong, { marginBottom: 6 }]}>Sex</Text>
          <Segmented label="Sex" options={SEX} value={draft.sex} onChange={(sex) => set({ sex })} />
        </View>
        <Text style={type.small}>
          {errors.height || errors.weight
            ? 'Body mass index appears once height and weight are filled in.'
            : `Body mass index ${bmi.toFixed(1)}, ${bmiLabel(bmi).text.toLowerCase()}.`}
        </Text>
      </View>
    </Sheet>
  );
}

function Reminders({ flush }: { flush: boolean }) {
  const { settings, granted, requestPermissions, saveSettings } = useNotifications();
  const toast = useToast();
  const { mealTimes, waterIntervalMinutes: every, quietHours } = settings;

  const enable = async () => {
    const ok = await requestPermissions();
    toast(ok ? 'Notifications are on' : 'Allow notifications for DesiFuel in your phone settings');
  };
  const setInterval = (min: number) =>
    saveSettings({ waterIntervalMinutes: Math.max(30, Math.min(480, min)) });

  return (
    <>
      <SectionTitle title="Reminders" style={flush && { marginTop: 0 }} />
      {!remindersSupported ? (
        <View style={{ marginBottom: space[3] }}>
          <Notice tone="info">Reminders arrive in the phone app, not in the browser.</Notice>
        </View>
      ) : granted === false ? (
        <View style={{ gap: 10, marginBottom: space[3] }}>
          <Notice tone="info">Notifications are off, so meal, water and workout reminders will not arrive.</Notice>
          <Button label="Turn on notifications" icon="notifications-outline" variant="secondary" size="sm" onPress={enable} />
        </View>
      ) : null}
      <Card style={{ paddingVertical: 6 }}>
        <Row
          title="Meals"
          subtitle="A nudge to log each meal"
          trailing={
            <Switch
              label="Meal reminders"
              value={settings.mealReminders}
              onValueChange={(v) => saveSettings({ mealReminders: v })}
            />
          }
        />
        {settings.mealReminders ? (
          <View style={styles.pair}>
            {MEAL_TIMES.map((m) => (
              <TimeField
                key={m.key}
                label={m.label}
                value={mealTimes[m.key]}
                onSave={(t) => saveSettings({ mealTimes: { ...mealTimes, [m.key]: t } })}
              />
            ))}
          </View>
        ) : null}
        <Divider />
        <Row
          title="Water"
          subtitle={
            settings.waterReminders ? `Up to ${Math.floor((24 * 60) / every)} times a day` : 'A nudge to drink a glass'
          }
          trailing={
            <Switch
              label="Water reminders"
              value={settings.waterReminders}
              onValueChange={(v) => saveSettings({ waterReminders: v })}
            />
          }
        />
        {settings.waterReminders ? (
          <View style={{ paddingBottom: space[4] }}>
            <Stepper
              label="water reminder interval"
              value={`Every ${every} min`}
              onDecrease={() => setInterval(every - 30)}
              onIncrease={() => setInterval(every + 30)}
              canDecrease={every > 30}
              canIncrease={every < 480}
            />
          </View>
        ) : null}
        <Divider />
        <Row
          title="Workout"
          subtitle="Once a day"
          trailing={
            <Switch
              label="Workout reminders"
              value={settings.workoutReminders}
              onValueChange={(v) => saveSettings({ workoutReminders: v })}
            />
          }
        />
        {settings.workoutReminders ? (
          <View style={styles.pair}>
            <TimeField
              label="Workout time"
              value={settings.workoutTime}
              onSave={(workoutTime) => saveSettings({ workoutTime })}
            />
          </View>
        ) : null}
        <Divider />
        <Row
          title="Quiet hours"
          subtitle="No water reminders between these times"
          trailing={
            <Switch
              label="Quiet hours"
              value={quietHours.enabled}
              onValueChange={(enabled) => saveSettings({ quietHours: { ...quietHours, enabled } })}
            />
          }
        />
        {quietHours.enabled ? (
          <View style={styles.pair}>
            <TimeField
              label="From"
              value={quietHours.start}
              onSave={(start) => saveSettings({ quietHours: { ...quietHours, start } })}
            />
            <TimeField
              label="To"
              value={quietHours.end}
              onSave={(end) => saveSettings({ quietHours: { ...quietHours, end } })}
            />
          </View>
        ) : null}
      </Card>
    </>
  );
}

/** 24-hour time. Types the colon for you (number pads have none) and saves only complete, valid times. */
function TimeField({ label, value, onSave }: { label: string; value: string; onSave: (t: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  return (
    <Field
      label={label}
      value={draft ?? value}
      onChangeText={(text) => {
        const digits = text.replace(/\D/g, '').slice(0, 4);
        const t = digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
        setLeft(false);
        if (/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) {
          setDraft(null);
          onSave(t);
        } else setDraft(t);
      }}
      onBlur={() => setLeft(true)}
      placeholder="HH:MM"
      keyboardType="number-pad"
      selectTextOnFocus
      error={draft !== null && left ? 'Use 24-hour time, like 08:00' : undefined}
      style={styles.measure}
    />
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingTop: space[4], paddingBottom: space[6] },
  // A steel bowl, like the empty katori
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 5,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontFamily: fonts.black, fontSize: 26, lineHeight: 32, color: colors.ink },
  targets: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[3], rowGap: space[4], marginTop: space[4] },
  target: { flexDirection: 'row', gap: space[2], flexGrow: 1, flexBasis: '40%', minWidth: 0 },
  swatch: { width: 10, height: 10, borderRadius: 5, marginTop: 8 },
  measures: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  measure: { flexGrow: 1, flexBasis: '40%', minWidth: 0 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3], paddingBottom: space[4] },
});
