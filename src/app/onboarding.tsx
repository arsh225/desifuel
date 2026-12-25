import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { ReactNode, useEffect, useState } from 'react';
import {
  Animated,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Katori, ThaliMark } from '@/components/Thali';
import {
  AnimatedNumber,
  Button,
  Card,
  Chip,
  Divider,
  Field,
  IconButton,
  OptionCard,
  Row,
  Segmented,
  useWide,
  type IconName,
} from '@/components/ui';
import { Reveal, useProgress } from '@/motion';
import { computeTargets, useStore } from '@/store';
import { colors, radius, space, type } from '@/theme';
import { ActivityLevel, DietPref, Goal, Sex } from '@/types';

const STEPS = 5;

const SEXES: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];

const ACTIVITIES: { key: ActivityLevel; title: string; sub: string; icon: IconName }[] = [
  { key: 'sedentary', title: 'Mostly sitting', sub: 'Desk job, little exercise', icon: 'cafe-outline' },
  { key: 'light', title: 'Lightly active', sub: '1 to 3 workouts a week', icon: 'walk-outline' },
  { key: 'moderate', title: 'Moderately active', sub: '3 to 5 workouts a week', icon: 'bicycle-outline' },
  { key: 'active', title: 'Very active', sub: '6 to 7 workouts a week', icon: 'barbell-outline' },
  { key: 'athlete', title: 'Athlete', sub: 'Training most days', icon: 'trophy-outline' },
];

const GOALS: { key: Goal; title: string; sub: string; icon: IconName; plan: string }[] = [
  {
    key: 'lose',
    title: 'Lose fat',
    sub: 'A steady deficit, no crash diets',
    icon: 'trending-down',
    plan: 'A gentle deficit to lose about 0.4 kg a week.',
  },
  {
    key: 'maintain',
    title: 'Maintain',
    sub: 'Keep your weight, build better habits',
    icon: 'swap-horizontal',
    plan: 'Matched to what your body uses in a day.',
  },
  {
    key: 'gain',
    title: 'Gain muscle',
    sub: 'A small surplus with high protein',
    icon: 'trending-up',
    plan: 'A small surplus to build lean mass.',
  },
];

const DIETS: { key: DietPref; label: string; icon: IconName }[] = [
  { key: 'veg', label: 'Vegetarian', icon: 'leaf-outline' },
  { key: 'eggetarian', label: 'Eggetarian', icon: 'egg-outline' },
  { key: 'nonveg', label: 'Non-veg', icon: 'fish-outline' },
  { key: 'vegan', label: 'Vegan', icon: 'nutrition-outline' },
];

type Range = readonly [number, number];
const AGE: Range = [12, 90];
const HEIGHT: Range = [120, 230];
const WEIGHT: Range = [30, 220];

const clamp = (n: number, [lo, hi]: Range) => Math.min(hi, Math.max(lo, n));
const rangeError = (text: string, [lo, hi]: Range, unit: string) => {
  const n = parseFloat(text);
  return n >= lo && n <= hi ? undefined : `Enter ${lo} to ${hi} ${unit}`;
};

/** Space the welcome copy and button need under the plate on phones. */
const WELCOME_COPY = 250;

export default function Onboarding() {
  const router = useRouter();
  const { completeOnboarding } = useStore();
  const wide = useWide();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [{ step, dir }, setNav] = useState({ step: 0, dir: 1 });
  const [name, setName] = useState('');
  const [sex, setSex] = useState<Sex>('male');
  const [age, setAge] = useState('28');
  const [height, setHeight] = useState('170');
  const [weight, setWeight] = useState('70');
  const [activity, setActivity] = useState<ActivityLevel>('light');
  const [goal, setGoal] = useState<Goal>('lose');
  const [diet, setDiet] = useState<DietPref>('veg');
  // Errors wait until a field is left or Continue is pressed, so half-typed numbers are not scolded.
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const ageN = clamp(parseInt(age, 10) || 28, AGE);
  const heightN = clamp(parseFloat(height) || 170, HEIGHT);
  const weightN = clamp(parseFloat(weight) || 70, WEIGHT);
  const targets = computeTargets({ sex, age: ageN, heightCm: heightN, weightKg: weightN, activity, goal });
  const bmi = weightN / Math.pow(heightN / 100, 2);

  const errors = {
    age: rangeError(age, AGE, 'years'),
    height: rangeError(height, HEIGHT, 'cm'),
    weight: rangeError(weight, WEIGHT, 'kg'),
  };
  const check = (key: keyof typeof errors) => ({
    error: checked[key] ? errors[key] : undefined,
    onBlur: () => setChecked((c) => ({ ...c, [key]: true })),
  });

  const go = (next: number) => {
    Keyboard.dismiss();
    Haptics.selectionAsync().catch(() => {});
    setNav({ step: next, dir: next > step ? 1 : -1 });
  };

  const finish = () => {
    completeOnboarding({
      name: name.trim() || 'Friend',
      sex,
      age: ageN,
      heightCm: heightN,
      weightKg: weightN,
      activity,
      goal,
      diet,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.replace('/(tabs)');
  };

  const next = () => {
    if (step === STEPS - 1) return finish();
    if (step === 1 && errors.age) return setChecked((c) => ({ ...c, age: true }));
    if (step === 2 && (errors.height || errors.weight))
      return setChecked((c) => ({ ...c, height: true, weight: true }));
    go(step + 1);
  };

  useEffect(() => {
    if (Platform.OS !== 'android' || step === 0) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      Keyboard.dismiss();
      setNav({ step: step - 1, dir: -1 });
      return true;
    });
    return () => sub.remove();
  }, [step]);

  // One value moves the plate from the welcome table to the head of the form, and raises the sheet under it.
  const p = useProgress(step > 0 ? 1 : 0);
  const to = (from: number, end: number) => p.interpolate({ inputRange: [0, 1], outputRange: [from, end] });

  const usable = window.height - insets.top - insets.bottom;
  const plate = Math.max(
    120,
    wide ? Math.min(window.width / 2 - 96, usable * 0.62, 460) : Math.min(window.width - 64, usable - WELCOME_COPY - 40, 340)
  );
  // Small enough to sit between the back button and "Step 2 of 5" at 320.
  const headPlate = Math.min(190, window.width - 188);
  const band = headPlate * 0.62 + 22;
  const welcomeY = insets.top + (usable - WELCOME_COPY) / 2;
  const headY = insets.top + band / 2;

  const thali = (
    <Animated.View
      pointerEvents="none"
      style={[
        { width: plate, height: plate },
        !wide && { position: 'absolute', alignSelf: 'center', top: welcomeY - plate / 2 },
        { transform: [{ translateY: to(0, wide ? 0 : headY - welcomeY) }, { scale: to(1, wide ? 0.88 : headPlate / plate) }] },
      ]}
    >
      <Animated.View
        style={{ transform: [{ perspective: 900 }, { rotateX: p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', wide ? '34deg' : '52deg'] }) }] }}
      >
        {/* Full on the welcome screen, then cleared: each finished step serves a bowl */}
        <ThaliMark size={plate} filled={step === 0 ? 3 : step - 1} />
      </Animated.View>
    </Animated.View>
  );

  const welcome = (
    <Slide key={0} dir={dir}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.welcome,
          wide
            ? { justifyContent: 'center' }
            : { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: insets.bottom + space[5] },
        ]}
      >
        <Text style={type.display} accessibilityRole="header">
          DesiFuel
        </Text>
        <Text style={[type.body, styles.pitch, !wide && { textAlign: 'center' }]}>
          Track calories and protein in the food you actually eat, from dal chawal to Sunday biryani.
        </Text>
        <Button
          label="Build my plan"
          variant={wide ? 'primary' : 'secondary'}
          onPress={next}
          style={{ alignSelf: wide ? 'flex-start' : 'stretch' }}
        />
        <Text style={[type.caption, { color: colors.ink, marginTop: 12 }]}>Two minutes. No account needed.</Text>
      </ScrollView>
    </Slide>
  );

  const firstName = name.trim().split(' ')[0];
  const steps: Record<number, ReactNode> = {
    1: (
      <>
        <Heading title="A little about you" body="This shapes your daily targets. You can change everything later." />
        <Field
          label="What should we call you?"
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          autoComplete="given-name"
          autoCapitalize="words"
        />
        <Text style={styles.label}>Sex</Text>
        <Segmented<Sex> label="Sex" options={SEXES} value={sex} onChange={setSex} />
        <Field
          label="Age"
          value={age}
          onChangeText={setAge}
          suffix="years"
          keyboardType="number-pad"
          style={{ marginTop: space[6], maxWidth: 200 }}
          {...check('age')}
        />
      </>
    ),
    2: (
      <>
        <Heading title="Your body" body="We use the Mifflin-St Jeor formula, the one dietitians use." />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Field
            label="Height"
            value={height}
            onChangeText={setHeight}
            suffix="cm"
            keyboardType="decimal-pad"
            style={{ flex: 1, minWidth: 0 }}
            {...check('height')}
          />
          <Field
            label="Weight"
            value={weight}
            onChangeText={setWeight}
            suffix="kg"
            keyboardType="decimal-pad"
            style={{ flex: 1, minWidth: 0 }}
            {...check('weight')}
          />
        </View>
        <View style={styles.bmi} accessible>
          <Text style={type.small}>Current BMI</Text>
          <Text style={type.numberMd}>{errors.height || errors.weight ? '–' : bmi.toFixed(1)}</Text>
        </View>
        <Text style={styles.label}>How active are you?</Text>
        <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="How active are you?">
          {ACTIVITIES.map((a) => (
            <OptionCard
              key={a.key}
              title={a.title}
              description={a.sub}
              icon={a.icon}
              selected={activity === a.key}
              onPress={() => setActivity(a.key)}
            />
          ))}
        </View>
      </>
    ),
    3: (
      <>
        <Heading title="Where are you headed?" body="Choose a goal. We will keep it realistic." />
        <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel="Goal">
          {GOALS.map((g) => (
            <OptionCard
              key={g.key}
              title={g.title}
              description={g.sub}
              icon={g.icon}
              selected={goal === g.key}
              onPress={() => setGoal(g.key)}
            />
          ))}
        </View>
        <Text style={styles.label}>What do you eat?</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {DIETS.map((d) => (
            <Chip key={d.key} label={d.label} icon={d.icon} active={diet === d.key} onPress={() => setDiet(d.key)} />
          ))}
        </View>
      </>
    ),
    4: (
      <>
        <Heading
          title={firstName ? `Your daily plan, ${firstName}` : 'Your daily plan'}
          body="A starting point. Log for a week, then adjust."
        />
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <AnimatedNumber value={targets.calorieTarget} style={type.numberHero} />
          <Text style={type.small}>kcal a day</Text>
        </View>
        <Text style={[type.body, { color: colors.inkMuted }]}>{GOALS.find((g) => g.key === goal)?.plan}</Text>
        <View style={styles.bowls}>
          {(
            [
              ['Protein', targets.proteinTarget, colors.protein],
              ['Carbs', targets.carbTarget, colors.carbs],
              ['Fat', targets.fatTarget, colors.fat],
            ] as const
          ).map(([label, grams, color], i) => (
            <View key={label} style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={`${label}: ${grams} grams`}>
              <Katori id={`plan-${label}`} size={76} ratio={0.86} color={color} delay={350 + i * 220} />
              <Text style={[type.numberMd, { marginTop: 8 }]}>
                {grams}
                <Text style={type.small}> g</Text>
              </Text>
              <Text style={type.caption}>{label}</Text>
            </View>
          ))}
        </View>
        <Reveal index={8}>
          <Card style={{ paddingVertical: 6 }}>
            <Row
              leading={<Ionicons name="water" size={22} color={colors.water} />}
              title={`${(targets.waterTargetMl / 1000).toFixed(1)} litres of water`}
              subtitle="Spread through the day, more on workout days"
            />
            <Divider inset={36} />
            <Row
              leading={<Ionicons name="body" size={22} color={colors.ink} />}
              title={`BMI ${bmi.toFixed(1)}, ${bmi < 18.5 ? 'underweight' : bmi < 25 ? 'healthy range' : bmi < 30 ? 'overweight' : 'obese range'}`}
              subtitle={`Based on ${weightN} kg at ${heightN} cm`}
            />
          </Card>
          <Text style={[type.caption, { marginTop: 12 }]}>Estimates only, not medical advice.</Text>
        </Reveal>
      </>
    ),
  };

  const form = (
    <>
      <View style={[styles.head, wide ? styles.headWide : { height: insets.top + band, paddingTop: insets.top + 10 }]}>
        <IconButton
          icon="arrow-back"
          label="Back"
          onPress={() => go(step - 1)}
          style={!wide && { backgroundColor: colors.haldiPressed }}
        />
        <Text style={[type.smallStrong, { lineHeight: 44 }]} accessibilityLiveRegion="polite">
          Step {step + 1} of {STEPS}
        </Text>
      </View>
      <Animated.View style={[styles.sheet, !wide && { transform: [{ translateY: to(window.height, 0) }] }]}>
        <Slide key={step} dir={dir}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.column, { paddingTop: space[6], paddingBottom: space[5] }]}
          >
            {steps[step]}
          </ScrollView>
        </Slide>
        <View style={[styles.column, { paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button label={step === 4 ? 'Start tracking' : step === 3 ? 'See my plan' : 'Continue'} onPress={next} />
        </View>
      </Animated.View>
    </>
  );

  return (
    <View style={[styles.root, wide && { flexDirection: 'row' }]}>
      {wide ? <View style={styles.panel}>{thali}</View> : thali}
      <KeyboardAvoidingView enabled={Platform.OS === 'ios'} behavior="padding" style={[{ flex: 1 }, wide && { backgroundColor: colors.bg }]}>
        {step === 0 ? welcome : form}
      </KeyboardAvoidingView>
    </View>
  );
}

/** Step entrance: from the right going forward, from the left going back. Remount it with a key. */
function Slide({ dir, children }: { dir: number; children: ReactNode }) {
  const p = useProgress(1, { duration: 380 });
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: p,
        transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [dir * 36, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

function Heading({ title, body }: { title: string; body: string }) {
  return (
    <View style={{ marginBottom: space[6] }}>
      <Text style={type.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={[type.body, { color: colors.inkMuted, marginTop: 4 }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.haldi, overflow: 'hidden' },
  panel: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space[5] },
  welcome: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space[6] },
  pitch: { maxWidth: 380, marginTop: 8, marginBottom: space[6] },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: space[5] },
  headWide: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingTop: space[8] },
  sheet: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  label: { ...type.smallStrong, marginTop: space[6], marginBottom: 8 },
  bmi: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space[4] },
  bowls: { flexDirection: 'row', gap: 8, marginTop: space[6], marginBottom: space[6] },
});
