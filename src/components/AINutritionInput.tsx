import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAINutrition } from '@/hooks/useAINutrition';
import { swapFood } from '@/lib/ai-nutrition';
import { Press, Reveal } from '@/motion';
import { colors, radius, space, type } from '@/theme';
import { FoodItem, MEALS, mealForNow, MealType, NutritionEstimate } from '@/types';
import { Sheet } from './feedback';
import { AnimatedNumber, Button, Card, Divider, Field, MacroLine, Notice, Row, Segmented, Skeleton } from './ui';

interface AINutritionInputProps {
  /** Logs the estimate. Without it the result is read only. */
  onResult?: (estimate: NutritionEstimate, meal: MealType) => void;
  meal?: MealType;
  date?: string;
  /** A single row that opens the assistant in a sheet, for embedding in other screens. */
  compact?: boolean;
  /** Text to start from. It is estimated straight away. */
  initialText?: string;
}

const EXAMPLES = [
  '2 aloo paratha with dahi',
  '1 katori dal tadka + 2 roti',
  'chicken biryani with raita',
  'masala dosa with sambar',
  'paneer butter masala + naan',
  'poha with peanuts and chai',
];

/** An estimate as a one-serving food, so it can go through the store's addFood. */
export const estimateToFood = (e: NutritionEstimate): FoodItem => {
  // The store scales from 100 g, so state the totals per 100 g of what was eaten
  const grams = e.grams || 100;
  const per100 = (total: number) => (total * 100) / grams;
  return {
    id: `ai-${Date.now()}`,
    name: e.ingredientBreakdown.map((i) => i.ingredient).join(', ') || 'AI estimated meal',
    category: 'AI Estimated',
    diet: 'veg',
    kcal: per100(e.kcal),
    protein: per100(e.protein),
    carbs: per100(e.carbs),
    fat: per100(e.fat),
    fiber: per100(e.fiber),
    servingVariants: [{ label: 'serving', grams, commonName: 'serving' }],
    servingLabel: 'serving',
    servingGrams: grams,
    source: 'AI Estimate',
    tags: ['ai-estimated'],
  };
};

export function AINutritionInput({ compact = false, ...props }: AINutritionInputProps) {
  const [open, setOpen] = useState(false);
  const [meal, setMeal] = useState<MealType>(props.meal ?? mealForNow());
  if (!compact) return <Assistant {...props} meal={props.meal ?? meal} />;

  const { onResult } = props;
  return (
    <>
      <Card onPress={() => setOpen(true)} accessibilityLabel="Describe a meal to estimate its nutrition">
        <Row
          style={{ paddingVertical: 0 }}
          leading={<Ionicons name="sparkles" size={24} color={colors.ink} />}
          title="Describe a meal"
          subtitle="Calories and macros from plain words"
          trailing={<Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />}
        />
      </Card>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Describe a meal">
        {onResult ? (
          <View style={{ marginBottom: space[4] }}>
            <Segmented<MealType>
              label="Meal"
              options={MEALS.map((m) => ({ value: m.key, label: m.label }))}
              value={meal}
              onChange={setMeal}
            />
          </View>
        ) : null}
        <Assistant
          {...props}
          meal={meal}
          onSheet
          onResult={
            onResult &&
            ((e, m) => {
              setOpen(false);
              onResult(e, m);
            })
          }
        />
      </Sheet>
    </>
  );
}

function Assistant({
  onResult,
  meal,
  initialText = '',
  onSheet,
}: Omit<AINutritionInputProps, 'compact' | 'meal'> & { meal: MealType; onSheet?: boolean }) {
  const { estimate, ready, loading, error, parse, clear } = useAINutrition();
  const [text, setText] = useState(initialText);
  const mealName = MEALS.find((m) => m.key === meal)?.label.toLowerCase();

  useEffect(() => {
    if (ready && initialText.trim()) parse(initialText);
    // Once, when the dishes are ready: later edits wait for the button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const run = () => {
    if (text.trim() && !loading) parse(text);
  };
  const startOver = () => {
    setText('');
    clear();
  };
  const swapIn = (name: string, dish: string) => {
    const next = swapFood(text, name, dish);
    setText(next);
    parse(next);
  };

  // A sheet is already white, so its content sits straight on it.
  const plate = onSheet ? { padding: 0, marginTop: space[6] } : { marginTop: space[5] };
  const rough = !!estimate && estimate.confidence <= 0.4;
  const counted = !!estimate?.ingredientBreakdown.length;

  const pill = (label: string, hint: string, onPress: () => void) => (
    <Press
      key={label}
      onPress={onPress}
      accessibilityLabel={hint}
      style={[styles.pill, onSheet && { backgroundColor: colors.surfaceAlt }]}
    >
      <Text style={type.smallStrong}>{label}</Text>
    </Press>
  );

  return (
    <View>
      <Field
        label="What did you eat?"
        value={text}
        onChangeText={setText}
        onClear={() => setText('')}
        placeholder="2 aloo paratha with dahi and 1 tsp ghee"
        multiline
        autoCapitalize="sentences"
        autoCorrect={false}
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        onSubmitEditing={run}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.examples}
        contentContainerStyle={styles.examplesContent}
      >
        {EXAMPLES.map((ex) => pill(ex, `Use example: ${ex}`, () => setText(ex)))}
      </ScrollView>
      <Button
        label="Estimate nutrition"
        variant={counted && onResult ? 'quiet' : 'primary'}
        onPress={run}
        loading={loading}
        disabled={!text.trim()}
      />

      {error && !loading ? (
        <View style={{ marginTop: space[4] }}>
          <Notice>{error}. Check the description and try again.</Notice>
        </View>
      ) : null}

      {loading
        ? null
        : estimate?.notFound.map(({ name, closest }) => (
            <View key={name} style={{ marginTop: space[4], gap: space[3] }}>
              <Notice tone="info">
                {`"${name}" is not in the dish list, so it is not counted. ${
                  closest.length ? 'Use one of these instead, or list what is in it.' : 'Try another name, or list what is in it.'
                }`}
              </Notice>
              {closest.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {closest.map((dish) => pill(dish, `Use ${dish} instead of ${name}`, () => swapIn(name, dish)))}
                </View>
              ) : null}
            </View>
          ))}

      {loading ? (
        <Card style={plate}>
          <View accessible accessibilityLabel="Estimating nutrition" style={{ gap: 12 }}>
            <Skeleton width={150} height={54} />
            <Skeleton width="80%" height={16} />
            <Skeleton height={48} />
            <Skeleton height={48} />
          </View>
        </Card>
      ) : estimate && counted ? (
        <Reveal>
          <Card style={plate}>
            <Text>
              <AnimatedNumber value={estimate.kcal} style={type.numberHero} />
              <Text style={type.small}> kcal{estimate.perServing ? ' per serving' : ''}</Text>
            </Text>
            <MacroLine protein={estimate.protein} carbs={estimate.carbs} fat={estimate.fat} style={{ marginTop: 6 }} />
            <Text style={[type.caption, { marginTop: 6 }]}>{Math.round(estimate.confidence * 100)}% confident</Text>

            {rough ? (
              <View style={{ marginTop: space[4] }}>
                <Notice tone="info">This is a rough guess. Check what we counted below before you add it.</Notice>
              </View>
            ) : null}

            <View style={{ marginTop: space[5] }}>
              <Text style={type.subheading} accessibilityRole="header">
                What we counted
              </Text>
              {estimate.ingredientBreakdown.map((item, i) => (
                <View key={i}>
                  {i ? <Divider /> : null}
                  <Row
                    title={item.ingredient}
                    subtitle={`Protein ${item.protein} g, carbs ${item.carbs} g, fat ${item.fat} g`}
                    trailing={
                      <Text style={type.numberSm}>
                        {Math.round(item.kcal)}
                        <Text style={type.caption}> kcal</Text>
                      </Text>
                    }
                  />
                </View>
              ))}
            </View>

            {estimate.assumptions.length ? (
              <View style={{ marginTop: space[4], gap: 6 }}>
                <Text style={type.subheading} accessibilityRole="header">
                  What we assumed
                </Text>
                {estimate.assumptions.map((a, i) => (
                  <Text key={i} style={type.small}>
                    {a}
                  </Text>
                ))}
              </View>
            ) : null}

            <View style={{ marginTop: space[6], gap: 10 }}>
              {onResult ? (
                <Button label={`Add to ${mealName}`} icon="add" onPress={() => onResult(estimate, meal)} />
              ) : null}
              <Button label="Start over" variant="quiet" onPress={startOver} />
            </View>
          </Card>
        </Reveal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Bleeds through the 20px page and sheet gutters
  examples: { marginHorizontal: -space[5], marginVertical: space[4], flexGrow: 0 },
  examplesContent: { gap: 8, paddingHorizontal: space[5] },
  pill: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
});

export default AINutritionInput;
