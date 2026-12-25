import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AINutritionInput, estimateToFood } from '@/components/AINutritionInput';
import { AIWorkoutInput } from '@/components/AIWorkoutInput';
import { Confirm, useToast } from '@/components/feedback';
import {
  AnimatedNumber,
  Button,
  Card,
  Chip,
  Columns,
  Divider,
  EmptyState,
  IconButton,
  MacroLine,
  Meter,
  Row,
  Screen,
  Stat,
  useWide,
  type IconName,
} from '@/components/ui';
import { prettyDate, prettyShort } from '@/format';
import { Reveal } from '@/motion';
import { dateKey, keyToDate, shiftKey, totals, useStore } from '@/store';
import { colors, space, type } from '@/theme';
import { LoggedFood, MEALS, mealForNow, MealType } from '@/types';

export default function DiaryScreen() {
  const router = useRouter();
  const wide = useWide();
  const toast = useToast();
  const { profile, getDay, addFood, removeFood, copyDay } = useStore();
  const today = dateKey();
  const [selected, setSelected] = useState(today);
  const [confirmCopy, setConfirmCopy] = useState(false);
  const day = getDay(selected);
  const t = totals(day);
  const isToday = selected === today;
  const prevKey = shiftKey(selected, -1);
  const prevCount = Object.values(getDay(prevKey).meals).flat().length;
  const empty = !t.kcal;
  const currentMeal = MEALS.find((m) => m.key === mealForNow()) ?? MEALS[0];

  if (!profile) return null;

  const remaining = profile.calorieTarget - t.kcal + t.burned;
  const over = remaining < 0;

  const openAdd = (meal: MealType) =>
    router.push({ pathname: '/add-food', params: { meal, date: selected } });

  const onRemove = (meal: MealType, food: LoggedFood) => {
    removeFood(selected, meal, food.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toast(`${food.name} removed from ${meal}`);
  };

  const onCopy = () => {
    copyDay(prevKey, selected);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    toast(`Meals from ${prettyShort(prevKey)} copied`);
  };

  const title = isToday ? 'Today' : selected === shiftKey(today, -1) ? 'Yesterday' : prettyShort(selected);
  const subtitle =
    title === prettyShort(selected)
      ? keyToDate(selected).toLocaleDateString('en-IN', { weekday: 'long' })
      : prettyDate(selected);

  const summary = (
    <View>
      {isToday ? null : (
        <View style={{ flexDirection: 'row', marginBottom: space[4] }}>
          <Chip label="Back to today" icon="calendar-outline" onPress={() => setSelected(today)} />
        </View>
      )}
      <Text>
        <AnimatedNumber value={t.kcal} style={type.numberHero} />
        <Text style={type.small}> of {profile.calorieTarget.toLocaleString('en-IN')} kcal</Text>
      </Text>
      <View style={{ marginTop: space[2], marginBottom: space[3] }}>
        <Meter
          value={t.kcal}
          max={profile.calorieTarget}
          color={over ? colors.danger : colors.ink}
          track={colors.surface}
          height={12}
          label="Calories eaten"
        />
      </View>
      <MacroLine protein={t.protein} carbs={t.carbs} fat={t.fat} />
      <View style={styles.stats}>
        <Stat value={Math.abs(remaining).toLocaleString('en-IN')} unit="kcal" label={over ? 'over target' : 'left to eat'} />
        <Stat value={t.burned.toLocaleString('en-IN')} unit="kcal" label="burned, added back" />
      </View>
      {empty ? (
        <EmptyState
          icon="restaurant-outline"
          title={isToday ? 'Nothing on the plate yet' : 'Nothing logged this day'}
          description={isToday ? 'Log your first dish and the day adds up here.' : 'You can still fill it in.'}
          action={
            <View style={{ gap: 10 }}>
              <Button
                label={`Add to ${currentMeal.label.toLowerCase()}`}
                icon="add"
                onPress={() => openAdd(currentMeal.key)}
              />
              {prevCount ? (
                <Button
                  label={`Copy meals from ${prettyShort(prevKey)}`}
                  size="sm"
                  variant="quiet"
                  onPress={() => setConfirmCopy(true)}
                />
              ) : null}
            </View>
          }
        />
      ) : null}
    </View>
  );

  const meals = (
    <View style={[{ gap: space[3] }, !wide && !empty && { marginTop: space[6] }]}>
      {MEALS.map((m, i) => {
        const items = day.meals[m.key];
        const kcal = items.reduce((s, f) => s + f.kcal, 0);
        return (
          <Reveal key={m.key} index={i}>
            <Card style={{ paddingVertical: 8 }}>
              <View style={styles.line}>
                <Row
                  style={{ flex: 1 }}
                  leading={<Ionicons name={m.icon as IconName} size={22} color={colors.ink} />}
                  title={m.label}
                  subtitle={items.length ? `${items.length} ${items.length > 1 ? 'items' : 'item'}` : 'Nothing yet'}
                  trailing={
                    kcal > 0 ? (
                      <Text style={type.numberMd}>
                        {kcal.toLocaleString('en-IN')}
                        <Text style={type.caption}> kcal</Text>
                      </Text>
                    ) : null
                  }
                />
                <IconButton
                  icon="add"
                  label={`Add to ${m.label.toLowerCase()}`}
                  tone={!empty && isToday && m.key === currentMeal.key ? 'haldi' : 'quiet'}
                  onPress={() => openAdd(m.key)}
                />
              </View>
              {items.map((f) => (
                <View key={f.id}>
                  <Divider />
                  <View style={styles.line}>
                    <Row
                      style={{ flex: 1 }}
                      title={f.name}
                      subtitle={`${f.grams} g · protein ${f.protein}, carbs ${f.carbs}, fat ${f.fat}`}
                      trailing={<Text style={type.numberSm}>{f.kcal}</Text>}
                    />
                    <IconButton
                      icon="close"
                      tone="bare"
                      label={`Remove ${f.name} from ${m.label.toLowerCase()}`}
                      onPress={() => onRemove(m.key, f)}
                      // Optical: the bare glyph lines up with the add button above
                      style={{ marginLeft: -8 }}
                    />
                  </View>
                </View>
              ))}
            </Card>
          </Reveal>
        );
      })}
      <Text style={type.caption}>Values are estimates.</Text>
    </View>
  );

  // Helpers sit after the meals: logging food is the screen's primary task
  const helpers = (
    <View style={{ gap: space[3], marginTop: space[6] }}>
      <AINutritionInput
        compact
        onResult={(estimate, meal) => {
          const food = estimateToFood(estimate);
          addFood(selected, meal, food, food.servingVariants[0]);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          toast(`Meal estimate added to ${meal}`);
        }}
      />
      <AIWorkoutInput compact />
    </View>
  );

  return (
    <Screen
      title={title}
      subtitle={subtitle}
      right={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton icon="chevron-back" label="Previous day" onPress={() => setSelected(prevKey)} />
          <IconButton
            icon="chevron-forward"
            label="Next day"
            onPress={() => setSelected(shiftKey(selected, 1))}
            disabled={selected >= today}
          />
        </View>
      }
    >
      <Columns
        left={
          <>
            {summary}
            {wide ? helpers : null}
          </>
        }
        right={
          <>
            {meals}
            {wide ? null : helpers}
          </>
        }
      />
      <Confirm
        visible={confirmCopy}
        title={`Copy meals from ${prettyShort(prevKey)}?`}
        message={`This adds ${prevCount} ${prevCount === 1 ? 'item' : 'items'} to ${isToday ? 'today' : prettyShort(selected)}, in the same meals. You can remove any of them afterwards.`}
        confirmLabel="Copy meals"
        onConfirm={onCopy}
        onClose={() => setConfirmCopy(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 12, marginTop: space[5] },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
