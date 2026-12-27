import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { ReactNode, useEffect, useMemo, useState } from 'react';
import { FlatList, Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AINutritionInput, estimateToFood } from '@/components/AINutritionInput';
import { Sheet, useToast } from '@/components/feedback';
import { Katori } from '@/components/Thali';
import {
  AnimatedNumber,
  Button,
  Chip,
  DietMark,
  Divider,
  EmptyState,
  Field,
  IconButton,
  Row,
  Segmented,
  Skeleton,
  Stepper,
  useWide,
} from '@/components/ui';
import { COMBOS, comboDiet, comboItems, comboStats } from '@/data/combos';
import { prettyDate, round1 } from '@/format';
import { useFoodDatabase } from '@/hooks/useFoodDatabase';
import { searchFoods } from '@/lib/ai-nutrition';
import { Press } from '@/motion';
import { dateKey, useStore } from '@/store';
import { colors, fonts, radius, space, type } from '@/theme';
import { FoodItem, MEALS, mealForNow, MealType } from '@/types';

type DietFilter = 'all' | 'veg' | 'egg' | 'nonveg';
type Mode = 'foods' | 'combos' | 'ai';

const DIET_FILTERS: { key: DietFilter; label: string }[] = [
  { key: 'veg', label: 'Veg' },
  { key: 'egg', label: 'Egg' },
  { key: 'nonveg', label: 'Non-veg' },
];

const MODES: { key: Mode; label: string }[] = [
  { key: 'foods', label: 'Dishes' },
  { key: 'combos', label: 'Thali combos' },
  { key: 'ai', label: 'Describe it' },
];

const matchesDiet = (diet: FoodItem['diet'], filter: DietFilter) =>
  filter === 'veg'
    ? diet === 'veg'
    : filter === 'egg'
      ? diet !== 'nonveg'
      : filter === 'nonveg'
        ? diet === 'nonveg'
        : true;

const tick = () => {
  Haptics.selectionAsync().catch(() => {});
};
const one = (p?: string | string[]) => (Array.isArray(p) ? p[0] : p);

export default function AddFoodScreen() {
  const router = useRouter();
  const wide = useWide();
  const toast = useToast();
  const params = useLocalSearchParams<{ meal?: string; date?: string; food?: string; describe?: string }>();
  const { addFood, toggleFavorite, profile, logs } = useStore();
  const { database, loading: dbLoading } = useFoodDatabase();

  const paramMeal = one(params.meal);
  const paramDate = one(params.date);
  const paramFood = one(params.food);
  const describe = one(params.describe) ?? '';
  const date = paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : dateKey();

  const [meal, setMeal] = useState<MealType>(MEALS.find((m) => m.key === paramMeal)?.key ?? mealForNow());
  const [mode, setMode] = useState<Mode>(describe ? 'ai' : 'foods');
  const [query, setQuery] = useState('');
  const [diet, setDiet] = useState<DietFilter>('all');
  const [category, setCategory] = useState('All');
  const [favOnly, setFavOnly] = useState(false);
  // `open` is separate so the sheet keeps its content while it slides away.
  const [pick, setPick] = useState<{ kind: 'food' | 'combo'; id: string } | null>(
    paramFood ? { kind: 'food', id: paramFood } : null
  );
  const [open, setOpen] = useState(!!paramFood);
  const [variantIndex, setVariantIndex] = useState(0);
  const [qty, setQty] = useState(1);

  // Reading all the names takes a slow phone a moment. Doing it as the screen opens keeps the first letter typed quick
  useEffect(() => {
    if (!database) return;
    const timer = setTimeout(() => searchFoods(database.items, ''), 300);
    return () => clearTimeout(timer);
  }, [database]);

  const favorites = useMemo(() => new Set(profile?.favorites ?? []), [profile?.favorites]);
  const q = query.trim().toLowerCase();

  const foods = useMemo(
    () =>
      (q && database ? searchFoods(database.items, q) : (database?.items ?? [])).filter(
        (f) =>
          (!favOnly || favorites.has(f.id)) &&
          (category === 'All' || f.category === category) &&
          matchesDiet(f.diet, diet)
      ),
    [database, q, diet, category, favOnly, favorites]
  );

  const combos = useMemo(() => {
    if (!database) return [];
    return COMBOS.filter((c) => {
      if (!matchesDiet(comboDiet(c, database), diet)) return false;
      const names = comboItems(c, database).map((i) => i.food.name);
      return !q || `${c.name} ${c.blurb} ${names.join(' ')}`.toLowerCase().includes(q);
    });
  }, [database, q, diet]);

  const recents = useMemo(() => {
    if (!database) return [];
    const out: FoodItem[] = [];
    const seen = new Set<string>();
    for (const day of Object.keys(logs).sort().reverse()) {
      for (const entry of Object.values(logs[day].meals).flat().reverse()) {
        const food = database.byId.get(entry.foodId);
        if (!food || seen.has(food.id) || !matchesDiet(food.diet, diet)) continue;
        seen.add(food.id);
        out.push(food);
        if (out.length === 8) return out;
      }
    }
    return out;
  }, [database, logs, diet]);

  const food = pick?.kind === 'food' ? database?.byId.get(pick.id) : undefined;
  const combo = pick?.kind === 'combo' ? COMBOS.find((c) => c.id === pick.id) : undefined;
  const stats = combo && database ? comboStats(combo, database) : null;
  const variant = food?.servingVariants[variantIndex] ?? food?.servingVariants[0];
  const grams = (variant?.grams ?? 0) * qty;
  const portion = (per100: number) => (per100 * grams) / 100;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const show = (kind: 'food' | 'combo', id: string) => {
    Keyboard.dismiss();
    setQty(1);
    setVariantIndex(0);
    setPick({ kind, id });
    setOpen(true);
    tick();
  };

  const stepQty = (delta: number) => {
    setQty((n) => Math.min(10, Math.max(0.5, Math.round((n + delta) * 2) / 2)));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const finish = (name: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    toast(`${name} added to ${meal}`);
    if (!open) return close();
    // Let the sheet finish leaving first: iOS can hang when a route closes under a presented Modal.
    setOpen(false);
    setTimeout(close, 240);
  };

  const confirmAdd = () => {
    if (!open) return; // second tap while the sheet is leaving
    if (food && variant) {
      addFood(date, meal, food, { ...variant, grams });
      finish(food.name);
    } else if (combo && database) {
      for (const item of combo.items) {
        const f = database.byId.get(item.foodId);
        // Log the grams the combo shows, even when no household serving matches them
        if (f)
          addFood(date, meal, f, f.servingVariants.find((v) => v.grams === item.grams) ?? { label: `${item.grams} g`, grams: item.grams });
      }
      finish(combo.name);
    }
  };

  const hasFilters = !!q || diet !== 'all' || category !== 'All' || favOnly;
  const clearFilters = () => {
    setQuery('');
    setDiet('all');
    setCategory('All');
    setFavOnly(false);
  };

  const gutter = { paddingHorizontal: wide ? 0 : space[5] };

  const controls = (
    <View style={[{ gap: space[3] }, gutter]}>
      <View style={styles.header}>
        <IconButton icon="close" label="Close" onPress={close} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.heading, { fontSize: 22 }]} accessibilityRole="header" numberOfLines={1}>
            Add to {meal}
          </Text>
          <Text style={type.small}>{prettyDate(date)}</Text>
        </View>
      </View>
      <Segmented<MealType>
        label="Meal"
        options={MEALS.map((m) => ({ value: m.key, label: m.label }))}
        value={meal}
        onChange={setMeal}
      />
      <View style={styles.modes} accessibilityRole="tablist" accessibilityLabel="Ways to add">
        {MODES.map((m) => {
          const active = mode === m.key;
          return (
            <Press
              key={m.key}
              onPress={() => {
                setMode(m.key);
                if (m.key === 'combos') setFavOnly(false);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.mode, active && { borderBottomColor: colors.ink }]}
            >
              <Text
                style={[type.subheading, !active && { fontFamily: fonts.medium, color: colors.inkMuted }]}
                numberOfLines={1}
              >
                {m.label}
              </Text>
            </Press>
          );
        })}
      </View>
      {mode === 'ai' ? null : (
        <Field
          label="Search"
          hideLabel
          icon="search"
          value={query}
          onChangeText={setQuery}
          onClear={() => setQuery('')}
          placeholder={mode === 'foods' ? 'Roti, dal, biryani, dosa' : 'Thalis and combos'}
          autoCorrect={false}
          returnKeyType="search"
        />
      )}
    </View>
  );

  const showRecents = mode === 'foods' && !q && !favOnly && category === 'All' && recents.length > 0;
  const count = mode === 'foods' ? foods.length : combos.length;

  const listHeader = (
    <View style={{ gap: space[2], paddingBottom: space[3] }}>
      <ChipRow>
        {mode === 'foods' ? (
          <Chip
            label="Saved"
            icon={favOnly ? 'star' : 'star-outline'}
            active={favOnly}
            onPress={() => {
              setFavOnly((v) => !v);
              tick();
            }}
          />
        ) : null}
        {DIET_FILTERS.map((d) => (
          <Chip
            key={d.key}
            label={d.label}
            active={diet === d.key}
            onPress={() => setDiet(diet === d.key ? 'all' : d.key)}
          />
        ))}
      </ChipRow>
      {mode === 'foods' ? (
        <ChipRow>
          {['All', ...(database?.categories ?? [])].map((c) => (
            <Chip key={c} label={c} active={category === c} onPress={() => setCategory(c)} />
          ))}
        </ChipRow>
      ) : null}
      {showRecents ? (
        <>
          <Text style={[type.subheading, styles.listTitle]} accessibilityRole="header">
            Recently logged
          </Text>
          <ChipRow>
            {recents.map((f) => (
              <Chip key={f.id} label={f.name} icon="time-outline" onPress={() => show('food', f.id)} />
            ))}
          </ChipRow>
        </>
      ) : null}
      {count ? (
        <Text style={[type.small, styles.listTitle]} accessibilityLiveRegion="polite">
          {count} {mode === 'foods' ? (count === 1 ? 'dish' : 'dishes') : count === 1 ? 'combo' : 'combos'}
        </Text>
      ) : null}
    </View>
  );

  const nothingSaved = mode === 'foods' && favOnly && !favorites.size;
  const empty = (
    <EmptyState
      icon={nothingSaved ? 'star-outline' : 'search'}
      title={nothingSaved ? 'No saved dishes yet' : mode === 'combos' ? 'No combo found' : 'No dish found'}
      description={
        nothingSaved
          ? 'Tap the star on any dish to keep it here for quick logging.'
          : 'Describe what you ate and get an estimate, or clear the filters.'
      }
      action={
        <View style={{ gap: 10 }}>
          {nothingSaved ? null : <Button label="Estimate it instead" icon="sparkles" onPress={() => setMode('ai')} />}
          {hasFilters ? (
            <Button
              label={favOnly ? 'Show all dishes' : 'Clear filters'}
              variant="quiet"
              size="sm"
              onPress={favOnly ? () => setFavOnly(false) : clearFilters}
            />
          ) : null}
        </View>
      }
    />
  );

  const listProps = {
    style: { flex: 1 },
    keyboardShouldPersistTaps: 'handled' as const,
    keyboardDismissMode: 'on-drag' as const,
    showsVerticalScrollIndicator: false,
    contentContainerStyle: { paddingTop: space[3], paddingBottom: space[16] },
    ListHeaderComponent: listHeader,
    ListEmptyComponent: empty,
  };

  const results = dbLoading ? (
    <View accessible accessibilityLabel="Loading dishes" style={{ padding: space[5], gap: 10 }}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} height={60} />
      ))}
    </View>
  ) : mode === 'ai' ? (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: space[5], paddingBottom: space[16] }}
    >
      <AINutritionInput
        meal={meal}
        date={date}
        initialText={query || describe}
        onResult={(estimate) => {
          const estimated = estimateToFood(estimate);
          addFood(date, meal, estimated, estimated.servingVariants[0]);
          finish('Meal estimate');
        }}
      />
    </ScrollView>
  ) : mode === 'foods' ? (
    <FlatList
      key="foods"
      {...listProps}
      data={foods}
      keyExtractor={(f) => f.id}
      renderItem={({ item, index }) => {
        const saved = favorites.has(item.id);
        return (
          <Plate index={index} last={foods.length - 1}>
            <Row
              style={{ flex: 1 }}
              leading={<DietMark diet={item.diet} />}
              title={item.name}
              subtitle={`${item.servingLabel} · ${round1((item.protein * item.servingGrams) / 100)} g protein`}
              trailing={<Kcal value={(item.kcal * item.servingGrams) / 100} />}
              accessibilityLabel={`${item.name}, ${item.servingLabel}, ${Math.round((item.kcal * item.servingGrams) / 100)} calories`}
              onPress={() => show('food', item.id)}
            />
            <IconButton
              icon={saved ? 'star' : 'star-outline'}
              tone="bare"
              label={saved ? `Remove ${item.name} from saved` : `Save ${item.name}`}
              onPress={() => {
                toggleFavorite(item.id);
                tick();
              }}
              style={{ marginRight: -10 }}
            />
          </Plate>
        );
      }}
    />
  ) : (
    <FlatList
      key="combos"
      {...listProps}
      data={combos}
      keyExtractor={(c) => c.id}
      renderItem={({ item, index }) => {
        if (!database) return null;
        const s = comboStats(item, database);
        return (
          <Plate index={index} last={combos.length - 1}>
            <Row
              style={{ flex: 1 }}
              leading={<DietMark diet={s.diet} />}
              title={item.name}
              subtitle={`${item.blurb}\n${item.items.length} items · ${s.protein} g protein`}
              trailing={<Kcal value={s.kcal} />}
              accessibilityLabel={`${item.name}, ${item.blurb}, ${s.kcal} calories`}
              onPress={() => show('combo', item.id)}
            />
          </Plate>
        );
      }}
    />
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={wide ? styles.wide : styles.phone}>
        <View style={wide && { width: 380 }}>{controls}</View>
        <View style={{ flex: 1, minWidth: 0 }}>{results}</View>
      </View>

      <Sheet
        visible={open && !!(food || stats)}
        onClose={() => setOpen(false)}
        title={food?.name ?? combo?.name ?? ''}
        footer={<Button label={`Add to ${meal}`} icon="add" onPress={confirmAdd} />}
      >
        {food && variant ? (
          <>
            <View style={styles.meta}>
              <DietMark diet={food.diet} />
              <Text style={[type.small, { flex: 1 }]}>
                {food.category} · {food.kcal} kcal per 100 g
              </Text>
            </View>
            <Nutrition
              kcal={portion(food.kcal)}
              protein={portion(food.protein)}
              carbs={portion(food.carbs)}
              fat={portion(food.fat)}
            />
            <Text style={[type.smallStrong, { marginBottom: 8 }]}>Serving</Text>
            <View style={styles.variants} accessibilityRole="radiogroup" accessibilityLabel="Serving">
              {food.servingVariants.map((v, i) => {
                const active = i === variantIndex;
                return (
                  <Press
                    key={i}
                    onPress={() => {
                      setVariantIndex(i);
                      tick();
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={`${v.label}, ${v.grams} grams`}
                    style={[styles.variant, active && { backgroundColor: colors.ink }]}
                  >
                    <Text style={[type.smallStrong, active && { color: colors.onInk }]}>{v.label}</Text>
                    <Text style={[type.caption, active && { color: colors.onInkMuted }]}>{v.grams} g</Text>
                  </Press>
                );
              })}
            </View>
            <View style={styles.quantity}>
              <Text style={type.smallStrong}>Quantity</Text>
              <Text style={type.small}>{round1(grams)} g in all</Text>
            </View>
            <Stepper
              label="quantity"
              value={String(qty)}
              onDecrease={() => stepQty(-0.5)}
              onIncrease={() => stepQty(0.5)}
              canDecrease={qty > 0.5}
              canIncrease={qty < 10}
            />
          </>
        ) : combo && stats && database ? (
          <>
            <View style={styles.meta}>
              <DietMark diet={stats.diet} />
              <Text style={[type.small, { flex: 1 }]}>{combo.blurb}</Text>
            </View>
            <Nutrition kcal={stats.kcal} protein={stats.protein} carbs={stats.carbs} fat={stats.fat} />
            {comboItems(combo, database).map((item, i) => (
              <View key={item.food.id}>
                {i ? <Divider /> : null}
                <Row title={item.food.name} subtitle={`${item.grams} g`} trailing={<Kcal value={item.kcal} />} />
              </View>
            ))}
          </>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}

/** Filters that scroll edge to edge on phones and wrap when there is room. */
function ChipRow({ children }: { children: ReactNode }) {
  const wide = useWide();
  if (wide) return <View style={[styles.chips, { flexWrap: 'wrap' }]}>{children}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }}
      contentContainerStyle={styles.chips}
    >
      {children}
    </ScrollView>
  );
}

/** One slice of the continuous white plate the virtualised rows sit on. */
function Plate({ index, last, children }: { index: number; last: number; children: ReactNode }) {
  return (
    <View style={[styles.plate, index === 0 && styles.plateTop, index === last && styles.plateBottom]}>
      {index ? <Divider inset={30} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>{children}</View>
    </View>
  );
}

function Kcal({ value }: { value: number }) {
  return (
    <Text style={type.numberSm}>
      {Math.round(value)}
      <Text style={type.caption}> kcal</Text>
    </Text>
  );
}

/** Live calories, and three bowls showing how much of the day's target this portion fills. */
function Nutrition({ kcal, protein, carbs, fat }: { kcal: number; protein: number; carbs: number; fat: number }) {
  const { profile } = useStore();
  const bowls = [
    { label: 'Protein', grams: protein, target: profile?.proteinTarget, color: colors.protein },
    { label: 'Carbs', grams: carbs, target: profile?.carbTarget, color: colors.carbs },
    { label: 'Fat', grams: fat, target: profile?.fatTarget, color: colors.fat },
  ];
  return (
    <View style={{ marginTop: space[4], marginBottom: space[6] }}>
      <Text>
        <AnimatedNumber value={kcal} style={type.numberHero} />
        <Text style={type.small}> kcal</Text>
      </Text>
      <View style={styles.bowls}>
        {bowls.map((b, i) => (
          <View key={b.label} style={{ flex: 1, alignItems: 'center' }}>
            <Katori
              id={`add-${b.label}`}
              size={72}
              ratio={b.target ? b.grams / b.target : 0}
              color={b.color}
              delay={i * 60}
            />
            <Text style={[type.numberMd, { marginTop: 6 }]}>
              {round1(b.grams)}
              <Text style={type.small}> g</Text>
            </Text>
            <Text style={type.caption}>{b.label}</Text>
          </View>
        ))}
      </View>
      <Text style={[type.caption, { textAlign: 'center', marginTop: 8 }]}>
        A full bowl is your target for the day
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  phone: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  wide: {
    flex: 1,
    flexDirection: 'row',
    gap: space[6],
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: space[10],
    paddingTop: space[4],
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: space[3] },
  modes: { flexDirection: 'row', gap: space[5] },
  mode: { height: 44, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: space[5] },
  listTitle: { paddingHorizontal: space[5], marginTop: space[2] },
  plate: { marginHorizontal: space[5], paddingHorizontal: 16, backgroundColor: colors.surface },
  plateTop: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  plateBottom: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bowls: { flexDirection: 'row', gap: 8, marginTop: space[4] },
  variants: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  variant: {
    minHeight: 52,
    minWidth: 80,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  quantity: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space[5], marginBottom: 8 },
});
