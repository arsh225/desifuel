import AsyncStorage from '@react-native-async-storage/async-storage';
import { Paths } from 'expo-file-system';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import {
  ActivityLevel,
  DayLog,
  DietPref,
  FoodItem,
  Goal,
  LoggedFood,
  LoggedWorkout,
  Logs,
  MealType,
  Profile,
  Sex,
  ServingVariant,
  emptyDay,
} from './types';
import { burnFor, findExercise } from './data/exercises';
import { loadFoodDatabase } from '@/hooks/useFoodDatabase';

const PROFILE_KEY = 'desifuel.profile.v1';
const LOGS_KEY = 'desifuel.logs.v1';

export const dateKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const keyToDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const shiftKey = (key: string, days: number) => {
  const d = keyToDate(key);
  d.setDate(d.getDate() + days);
  return dateKey(d);
};

const ACTIVITY_MULT: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

export function computeTargets(p: {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: Goal;
}) {
  const bmr =
    p.sex === 'male'
      ? 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + 5
      : 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age - 161;
  const tdee = bmr * ACTIVITY_MULT[p.activity];
  const adjusted = tdee + (p.goal === 'lose' ? -450 : p.goal === 'gain' ? 300 : 0);
  const calorieTarget = Math.max(1200, Math.round(adjusted / 10) * 10);
  const proteinTarget = Math.round(p.weightKg * (p.goal === 'lose' ? 1.8 : p.goal === 'gain' ? 1.8 : 1.4));
  const fatTarget = Math.round(p.weightKg * 0.8);
  const carbTarget = Math.max(
    60,
    Math.round((calorieTarget - proteinTarget * 4 - fatTarget * 9) / 4)
  );
  const waterTargetMl = Math.round((p.weightKg * 35) / 250) * 250;
  return { calorieTarget, proteinTarget, carbTarget, fatTarget, waterTargetMl };
}

export function newProfile(): Profile {
  const base = {
    name: '',
    sex: 'male' as Sex,
    age: 28,
    heightCm: 170,
    weightKg: 70,
    activity: 'light' as ActivityLevel,
    goal: 'lose' as Goal,
    diet: 'veg' as DietPref,
  };
  return {
    ...base,
    ...computeTargets(base),
    favorites: [],
    onboarded: false,
  };
}

export function totals(day: DayLog | undefined) {
  const empty = { kcal: 0, protein: 0, carbs: 0, fat: 0, burned: 0 };
  if (!day) return empty;
  const foods = Object.values(day.meals).flat();
  return {
    kcal: Math.round(foods.reduce((s, f) => s + f.kcal, 0)),
    protein: Math.round(foods.reduce((s, f) => s + f.protein, 0)),
    carbs: Math.round(foods.reduce((s, f) => s + f.carbs, 0)),
    fat: Math.round(foods.reduce((s, f) => s + f.fat, 0)),
    burned: Math.round(day.workouts.reduce((s, w) => s + w.kcalBurned, 0)),
  };
}

export function streakOf(logs: Logs, today: string) {
  let streak = 0;
  let key = today;
  while (true) {
    const day = logs[key];
    const hasFood = day && Object.values(day.meals).some((m) => m.length > 0);
    if (!hasFood) break;
    streak += 1;
    key = shiftKey(key, -1);
  }
  return streak;
}

interface Store {
  loading: boolean;
  profile: Profile | null;
  logs: Logs;
  completeOnboarding: (p: Omit<Profile, 'calorieTarget' | 'proteinTarget' | 'carbTarget' | 'fatTarget' | 'waterTargetMl' | 'onboarded'>) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  addFood: (date: string, meal: MealType, food: FoodItem, servingVariant: ServingVariant) => void;
  removeFood: (date: string, meal: MealType, id: string) => void;
  addWater: (date: string, ml: number) => void;
  logWorkout: (date: string, exerciseId: string, minutes: number) => void;
  removeWorkout: (date: string, id: string) => void;
  setWeight: (date: string, kg: number) => void;
  toggleFavorite: (foodId: string) => void;
  copyDay: (fromDate: string, toDate: string) => void;
  resetAll: () => void;
  getDay: (date: string) => DayLog;
}

const StoreContext = createContext<Store | null>(null);

/** Everything DesiFuel keeps on the device: profile, diary, workout plan, reminder settings and exported files. */
async function eraseDevice() {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('desifuel.')));
  if (Platform.OS === 'web') return; // the web export goes to the clipboard, not a file
  for (const file of Paths.cache.list()) {
    if (file.name.startsWith('desifuel-progress-')) file.delete();
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [logs, setLogs] = useState<Logs>({});
  const hydrated = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const [p, l] = await Promise.all([
          AsyncStorage.getItem(PROFILE_KEY),
          AsyncStorage.getItem(LOGS_KEY),
        ]);
        if (p) setProfile(JSON.parse(p));
        if (l) setLogs(JSON.parse(l));
      } catch {
        // start fresh on corrupt storage
      } finally {
        hydrated.current = true;
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile)).catch(() => {});
  }, [profile]);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs)).catch(() => {});
  }, [logs]);

  const mutateDay = useCallback(
    (date: string, fn: (day: DayLog) => DayLog) => {
      setLogs((prev) => ({ ...prev, [date]: fn(prev[date] ?? emptyDay()) }));
    },
    []
  );

  const completeOnboarding = useCallback<Store['completeOnboarding']>((p) => {
    setProfile({ ...p, ...computeTargets(p), onboarded: true });
  }, []);

  const updateProfile = useCallback<Store['updateProfile']>((patch) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      const targets = computeTargets(next);
      return { ...next, ...targets };
    });
  }, []);

  const addFood = useCallback<Store['addFood']>(
    (date, meal, food, servingVariant) => {
      const ratio = servingVariant.grams / 100;
      const entry: LoggedFood = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        foodId: food.id,
        name: food.name,
        grams: servingVariant.grams,
        kcal: Math.round(food.kcal * ratio),
        protein: Math.round(food.protein * ratio * 10) / 10,
        carbs: Math.round(food.carbs * ratio * 10) / 10,
        fat: Math.round(food.fat * ratio * 10) / 10,
        meal,
      };
      mutateDay(date, (day) => ({
        ...day,
        meals: { ...day.meals, [meal]: [...day.meals[meal], entry] },
      }));
    },
    [mutateDay]
  );

  const removeFood = useCallback<Store['removeFood']>(
    (date, meal, id) => {
      mutateDay(date, (day) => ({
        ...day,
        meals: { ...day.meals, [meal]: day.meals[meal].filter((f) => f.id !== id) },
      }));
    },
    [mutateDay]
  );

  const addWater = useCallback<Store['addWater']>(
    (date, ml) => {
      mutateDay(date, (day) => ({ ...day, waterMl: Math.max(0, day.waterMl + ml) }));
    },
    [mutateDay]
  );

  const logWorkout = useCallback<Store['logWorkout']>(
    (date, exerciseId, minutes) => {
      const ex = findExercise(exerciseId);
      if (!ex || !profile) return;
      const entry: LoggedWorkout = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        exerciseId,
        name: ex.name,
        minutes,
        kcalBurned: burnFor(ex.met, profile.weightKg, minutes),
      };
      mutateDay(date, (day) => ({ ...day, workouts: [...day.workouts, entry] }));
    },
    [mutateDay, profile]
  );

  const removeWorkout = useCallback<Store['removeWorkout']>(
    (date, id) => {
      mutateDay(date, (day) => ({
        ...day,
        workouts: day.workouts.filter((w) => w.id !== id),
      }));
    },
    [mutateDay]
  );

  const setWeight = useCallback<Store['setWeight']>(
    (date, kg) => {
      mutateDay(date, (day) => ({ ...day, weightKg: kg }));
      setProfile((prev) => {
        if (!prev) return prev;
        const next = { ...prev, weightKg: kg };
        return { ...next, ...computeTargets(next) };
      });
    },
    [mutateDay]
  );

  const toggleFavorite = useCallback<Store['toggleFavorite']>((foodId) => {
    setProfile((prev) => {
      if (!prev) return prev;
      const favorites = prev.favorites ?? [];
      return {
        ...prev,
        favorites: favorites.includes(foodId)
          ? favorites.filter((id) => id !== foodId)
          : [...favorites, foodId],
      };
    });
  }, []);

  const copyDay = useCallback<Store['copyDay']>((fromDate, toDate) => {
    setLogs((prev) => {
      const src = prev[fromDate];
      if (!src) return prev;
      const dst = prev[toDate] ?? emptyDay();
      const meals = { ...dst.meals };
      (Object.keys(src.meals) as MealType[]).forEach((meal) => {
        const copied = src.meals[meal].map((f) => ({
          ...f,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        }));
        meals[meal] = [...meals[meal], ...copied];
      });
      return { ...prev, [toDate]: { ...dst, meals } };
    });
  }, []);

  const resetAll = useCallback(() => {
    setProfile(null);
    setLogs({});
    eraseDevice().catch((e) => console.error('Could not delete all data:', e));
  }, []);

  const getDay = useCallback(
    (date: string) => logs[date] ?? emptyDay(),
    [logs]
  );

  // Re-persist when the app backgrounds (some platforms kill the JS thread).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && hydrated.current) {
        AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile)).catch(() => {});
        AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs)).catch(() => {});
      }
    });
    return () => sub.remove();
  }, [profile, logs]);

  const value = useMemo<Store>(
    () => ({
      loading,
      profile,
      logs,
      completeOnboarding,
      updateProfile,
      addFood,
      removeFood,
      addWater,
      logWorkout,
      removeWorkout,
      setWeight,
      toggleFavorite,
      copyDay,
      resetAll,
      getDay,
    }),
    [
      loading,
      profile,
      logs,
      completeOnboarding,
      updateProfile,
      addFood,
      removeFood,
      addWater,
      logWorkout,
      removeWorkout,
      setWeight,
      toggleFavorite,
      copyDay,
      resetAll,
      getDay,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

/** An exercise's name in the language picked under You. `name` is the English one. */
export function useExerciseName() {
  const hindi = useStore().profile?.exerciseNames === 'hi';
  return (id: string, name: string) => (hindi && findExercise(id)?.hindi) || name;
}
