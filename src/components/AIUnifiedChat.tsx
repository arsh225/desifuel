import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useAIChat } from '@/hooks/useUnifiedAI';
import { Reveal, useReducedMotion } from '@/motion';
import { dateKey, useExerciseName } from '@/store';
import { colors, radius, space, type } from '@/theme';
import { DailyWorkout, mealForNow, NutritionEstimate, UnifiedAction, UnifiedResponse, WorkoutPlan } from '@/types';
import { Katori } from './Thali';
import {
  Button,
  Card,
  Chip,
  Divider,
  EmptyState,
  Field,
  IconButton,
  MacroLine,
  Notice,
  Row,
  Stat,
  useWide,
  type IconName,
} from './ui';

interface AIUnifiedChatProps {
  /** Ask bar for embedding in a scrolling page: no heading, newest answer directly under the bar. */
  compact?: boolean;
  /** The question field gained focus: scroll it clear of the keyboard. */
  onFocus?: () => void;
  /** Replaces the default navigation when an action button is pressed. */
  onAction?: (action: UnifiedAction) => void;
}

const SUGGESTIONS = [
  '2 aloo paratha with dahi nutrition',
  'Create a workout plan for me',
  'Am I hitting my protein goal?',
  'How many calories in chicken biryani?',
  "Today's workout",
];

const ACTION_ICONS: Record<UnifiedAction['type'], IconName> = {
  log_food: 'add',
  start_workout: 'play',
  view_plan: 'list',
  generate_plan: 'add-circle',
  view_diary: 'calendar',
  view_progress: 'trending-up',
};

interface Turn {
  question: string;
  answer?: string;
  response?: UnifiedResponse;
  /** The hook reports failures as an "Error: ..." answer. */
  error?: string;
}

function toTurns(messages: ReturnType<typeof useAIChat>['messages']): Turn[] {
  const turns: Turn[] = [];
  for (const m of messages) {
    const last = turns[turns.length - 1];
    if (m.role === 'user') turns.push({ question: m.content });
    else if (last && m.content.startsWith('Error: ')) last.error = m.content.slice(7);
    else if (last) Object.assign(last, { answer: m.content, response: m.response });
  }
  // A failed turn that was retried is replaced by its retry.
  return turns.filter((t, i) => !(t.error && turns[i + 1]?.question === t.question));
}

/** The engine answers in markdown with emoji. Drop both, plus any line the result cards already show. */
function plainText({ text, nutrition, workout }: UnifiedResponse) {
  return text
    .split('\n')
    .filter((l) => !(nutrition && /Nutrition Estimate|kcal\*\* \||^\*?• .*kcal|^\*+$/.test(l)))
    .filter((l) => !(workout && 'day' in workout && /Today's Workout\*\*|^\d+\. |min \| /.test(l)))
    .map((l) =>
      l
        .replace(/[\uD83C-\uD83E][\uDC00-\uDFFF]|[\u23F1\u2600-\u27BF]|\uFE0F/g, '')
        .replace(/\*/g, '')
        .trim()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function AIUnifiedChat({ compact = false, onAction, onFocus }: AIUnifiedChatProps) {
  const { messages, input, setInput, sendMessage, loading, clear } = useAIChat();
  const router = useRouter();
  const scroll = useRef<ScrollViewInstance>(null);
  const turns = toTurns(messages);

  const ask = (text: string) => {
    if (!text.trim() || loading) return;
    Keyboard.dismiss();
    sendMessage(text);
  };

  const act = (action: UnifiedAction) => {
    if (onAction) return onAction(action);
    switch (action.type) {
      case 'log_food':
        return router.push({ pathname: '/add-food', params: { meal: mealForNow(), date: dateKey(), describe: action.payload?.text } });
      case 'view_diary':
        return router.push('/(tabs)/diary');
      case 'view_progress':
        return router.push('/(tabs)/progress');
      default:
        return router.push('/(tabs)/exercise');
    }
  };

  const bar = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Field
        onFocus={onFocus}
        label="Ask about food, workouts or progress"
        hideLabel
        placeholder="Ask about food or workouts"
        value={input}
        onChangeText={setInput}
        onClear={() => setInput('')}
        onSubmitEditing={() => ask(input)}
        returnKeyType="send"
        maxLength={500}
        style={{ flex: 1, minWidth: 0 }}
      />
      <IconButton
        icon="arrow-up"
        label="Send"
        tone="haldi"
        size={52}
        disabled={!input.trim() || loading}
        onPress={() => ask(input)}
      />
    </View>
  );

  const conversation = (compact ? [...turns].reverse() : turns).map((turn) => {
    const i = turns.indexOf(turn);
    return (
      <TurnView
        key={i}
        turn={turn}
        latest={i === turns.length - 1}
        loading={loading}
        onAsk={ask}
        onAction={act}
      />
    );
  });

  if (compact) {
    return (
      <View style={{ gap: space[3] }}>
        {bar}
        {turns.length ? (
          <>
            <View style={{ gap: space[8], marginTop: space[2] }}>{conversation}</View>
            <Button
              label="Clear conversation"
              variant="quiet"
              size="sm"
              disabled={loading}
              onPress={clear}
              style={{ alignSelf: 'flex-start', marginTop: space[2] }}
            />
          </>
        ) : (
          <Prompts items={SUGGESTIONS.slice(0, 4)} onPick={ask} />
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, paddingHorizontal: space[5] }}>
      <View style={styles.header}>
        <Text style={[type.heading, { flex: 1 }]} accessibilityRole="header">
          Ask DesiFuel
        </Text>
        <IconButton icon="refresh" label="Clear conversation" disabled={loading || !turns.length} onPress={clear} />
      </View>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: space[8], paddingBottom: space[5] }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => turns.length && scroll.current?.scrollToEnd({ animated: true })}
      >
        {turns.length ? (
          conversation
        ) : (
          <EmptyState
            icon="chatbubble-outline"
            title="What do you want to know?"
            description="Ask about a meal, a workout or how today is going."
          />
        )}
      </ScrollView>
      <View style={{ gap: space[3], paddingVertical: space[3] }}>
        {turns.length ? null : <Prompts items={SUGGESTIONS} onPick={ask} />}
        {bar}
      </View>
    </View>
  );
}

function TurnView({
  turn,
  latest,
  loading,
  onAsk,
  onAction,
}: {
  turn: Turn;
  latest: boolean;
  loading: boolean;
  onAsk: (text: string) => void;
  onAction: (action: UnifiedAction) => void;
}) {
  const { question, response, error } = turn;
  const text = response ? plainText(response) : '';
  return (
    <View style={{ gap: space[3] }}>
      <View style={styles.question}>
        <Text style={[type.body, { color: colors.onInk }]}>{question}</Text>
      </View>
      {error ? (
        <>
          <Notice>{error}</Notice>
          {latest ? (
            <Button
              label="Try again"
              icon="refresh"
              variant="secondary"
              size="sm"
              disabled={loading}
              onPress={() => onAsk(question)}
              style={{ alignSelf: 'flex-start' }}
            />
          ) : null}
        </>
      ) : response ? (
        <Reveal style={{ gap: space[3] }}>
          {response.nutrition ? <NutritionCard estimate={response.nutrition} /> : null}
          {response.workout ? <WorkoutCard workout={response.workout} /> : null}
          {text ? (
            <Text style={[type.body, { maxWidth: 560 }]} accessibilityLiveRegion="polite">
              {text}
            </Text>
          ) : null}
          {latest && response.actions?.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {response.actions.map((a, i) => (
                <Button
                  key={i}
                  label={a.label.charAt(0) + a.label.slice(1).toLowerCase()}
                  icon={ACTION_ICONS[a.type]}
                  size="sm"
                  variant={i === 0 ? 'secondary' : 'quiet'}
                  onPress={() => onAction(a)}
                />
              ))}
            </View>
          ) : null}
          {latest && response.followUpQuestions?.length ? (
            <Prompts items={response.followUpQuestions} onPick={onAsk} disabled={loading} />
          ) : null}
        </Reveal>
      ) : (
        <Thinking />
      )}
    </View>
  );
}

function Prompts({ items, onPick, disabled }: { items: string[]; onPick: (text: string) => void; disabled?: boolean }) {
  // On phones the row runs to the screen edge, cancelling the page padding.
  const bleed = useWide() ? 0 : space[5];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0, marginHorizontal: -bleed }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: bleed }}
    >
      {items.map((q) => (
        <Chip key={q} label={q} disabled={disabled} onPress={() => onPick(q)} />
      ))}
    </ScrollView>
  );
}

function NutritionCard({ estimate }: { estimate: NutritionEstimate }) {
  const { kcal, protein, carbs, fat, confidence, ingredientBreakdown, assumptions, warnings } = estimate;
  return (
    <Card>
      <Text style={type.numberLg}>
        {Math.round(kcal).toLocaleString('en-IN')}
        <Text style={type.small}> kcal</Text>
      </Text>
      <MacroLine protein={protein} carbs={carbs} fat={fat} style={{ marginTop: 4 }} />
      {ingredientBreakdown.length ? (
        <View style={{ marginTop: space[3] }}>
          {ingredientBreakdown.map((it, i) => (
            <View key={i}>
              <Divider />
              <View style={{ paddingVertical: 10 }}>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Text style={[type.bodyStrong, { flex: 1 }]}>{it.ingredient}</Text>
                  <Text style={[type.numberSm, { lineHeight: 23 }]}>
                    {Math.round(it.kcal)}
                    <Text style={type.small}> kcal</Text>
                  </Text>
                </View>
                <MacroLine protein={it.protein} carbs={it.carbs} fat={it.fat} />
              </View>
            </View>
          ))}
        </View>
      ) : null}
      <Divider />
      <Text style={[type.small, { marginTop: space[3] }]}>
        {[`Estimate, ${Math.round(confidence * 100)}% confident.`, ...assumptions, ...warnings].join('\n')}
      </Text>
    </Card>
  );
}

function WorkoutCard({ workout }: { workout: DailyWorkout | WorkoutPlan }) {
  const today = 'day' in workout;
  const nameOf = useExerciseName();
  const rows = today
    ? workout.day.exercises.map((e) => ({
        title: nameOf(e.exerciseId, e.name),
        subtitle: [`${e.sets} × ${e.reps || `${e.durationMinutes} min`}`, e.rpe ? `RPE ${e.rpe}` : '']
          .filter(Boolean)
          .join(', '),
      }))
    : (workout.weeks[0]?.days ?? []).map((d) => ({
        title: d.name,
        subtitle: d.exercises.map((e) => nameOf(e.exerciseId, e.name)).join(', '),
      }));
  return (
    <Card style={{ paddingBottom: 6 }}>
      <Text style={type.heading}>{today ? workout.day.name : workout.name}</Text>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: space[3], marginBottom: space[3] }}>
        {today ? (
          <>
            <Stat value={Math.round(workout.day.totalMinutes)} unit="min" label={`${workout.day.focus} focus`} />
            <Stat value={workout.day.estimatedBurn} unit="kcal" label="estimated burn" />
          </>
        ) : (
          <>
            <Stat value={workout.durationWeeks} label="weeks" />
            <Stat value={workout.constraints.daysPerWeek} label="days a week" />
            <Stat value={workout.constraints.minutesPerSession} unit="min" label="a session" />
          </>
        )}
      </View>
      {rows.map((r, i) => (
        <View key={i}>
          <Divider />
          <Row title={r.title} subtitle={r.subtitle} />
        </View>
      ))}
    </Card>
  );
}

/** Three katoris taking turns while an answer is prepared. */
function Thinking() {
  const reduce = useReducedMotion();
  const [p] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.timing(p, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [p, reduce]);
  return (
    <View
      accessible
      accessibilityLabel="Thinking"
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
    >
      {[colors.protein, colors.carbs, colors.fat].map((color, i) => {
        const peak = 0.25 + i * 0.25;
        return (
          <Animated.View
            key={color}
            style={{
              transform: [
                {
                  scale: p.interpolate({
                    inputRange: [0, peak - 0.2, peak, peak + 0.2, 1],
                    outputRange: [0.8, 0.8, 1.1, 0.8, 0.8],
                  }),
                },
              ],
            }}
          >
            <Katori id={`think${i}`} size={22} ratio={0.86} color={color} />
          </Animated.View>
        );
      })}
      <Text style={[type.small, { marginLeft: 4 }]}>Thinking</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: space[3] },
  question: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderBottomRightRadius: 6,
    backgroundColor: colors.ink,
  },
});

export default AIUnifiedChat;
