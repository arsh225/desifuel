export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete';
export type Goal = 'lose' | 'maintain' | 'gain';
export type DietPref = 'veg' | 'eggetarian' | 'nonveg' | 'vegan';

export type ExerciseLanguage = 'en' | 'hi';

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: Goal;
  diet: DietPref;
  calorieTarget: number;
  proteinTarget: number; // g
  carbTarget: number; // g
  fatTarget: number; // g
  waterTargetMl: number;
  favorites?: string[];
  /** Language for exercise names. English when unset. */
  exerciseNames?: ExerciseLanguage;
  onboarded: boolean;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export const MEALS: { key: MealType; label: string; icon: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'sunny-outline' },
  { key: 'lunch', label: 'Lunch', icon: 'restaurant-outline' },
  { key: 'dinner', label: 'Dinner', icon: 'moon-outline' },
  { key: 'snacks', label: 'Snacks', icon: 'cafe-outline' },
];

/** The meal someone is most likely logging right now. */
export const mealForNow = (): MealType => {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 19) return 'snacks';
  return 'dinner';
};

export interface LoggedFood {
  id: string;
  foodId: string;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  meal: MealType;
}

export interface LoggedWorkout {
  id: string;
  exerciseId: string;
  name: string;
  minutes: number;
  kcalBurned: number;
}

export interface DayLog {
  meals: Record<MealType, LoggedFood[]>;
  waterMl: number;
  workouts: LoggedWorkout[];
  weightKg: number | null;
}

export type Logs = Record<string, DayLog>; // keyed by yyyy-mm-dd

export const emptyDay = (): DayLog => ({
  meals: { breakfast: [], lunch: [], dinner: [], snacks: [] },
  waterMl: 0,
  workouts: [],
  weightKg: null,
});

export interface ServingVariant {
  label: string;           // e.g., '1 katori', '2 chammach', '1 roti'
  grams: number;           // weight in grams
  commonName?: string;     // e.g., 'small bowl', 'tablespoon'
}

export interface FoodItem {
  id: string;
  name: string;
  /** Other names people type for it, e.g. 'ghee roti' for "Roti with ghee". Spellings and translations of single words live in ai-nutrition.ts. */
  aliases?: string[];
  category: string;
  diet: 'veg' | 'egg' | 'nonveg' | 'vegan';
  // Per 100g (cooked unless noted)
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  // Micronutrients (optional, where reliable data exists)
  sodium?: number;         // mg per 100g
  calcium?: number;        // mg per 100g
  iron?: number;           // mg per 100g
  // Serving variants (Indian household measures)
  servingVariants: ServingVariant[];
  // Default serving (backward compat)
  servingLabel: string;
  servingGrams: number;
  // Data provenance
  source?: string;         // e.g., 'IFCT 2017', 'USDA', 'NIN', 'measured', 'USDA, home recipe' or 'USDA and NIN, home recipe' (worked out from a recipe)
  sourceUrl?: string;
  // Cooking method note
  prepNote?: string;       // e.g., 'cooked with 1 tsp oil', 'raw weight'
  // Regional tags
  regions?: string[];      // e.g., ['North', 'South', 'Gujarati', 'Bengali']
  // Tags for search/filtering
  tags?: string[];         // e.g., ['high-protein', 'breakfast'], 'ingredient' for raw things nobody eats as they are
}

export interface FoodDatabase {
  items: FoodItem[];
  byId: Map<string, FoodItem>;
  byCategory: Map<string, FoodItem[]>;
  categories: string[];
  stats: {
    total: number;
    byCategory: Record<string, number>;
    byDiet: Record<string, number>;
  };
}

export type FoodDatabaseType = FoodDatabase;

export interface Exercise {
  id: string;
  name: string;
  hindi: string;
  category: 'Yoga & Pranayam' | 'Cardio' | 'Strength' | 'Sports' | 'Home Workouts';
  met: number;
}

// ============================================================================
// AI WORKOUT TYPES
// ============================================================================

export type EquipmentLevel = 'none' | 'basic' | 'full';

export type WorkoutPreference = 
  | 'yoga' 
  | 'bodyweight' 
  | 'weights' 
  | 'hiit' 
  | 'running' 
  | 'cycling' 
  | 'sports' 
  | 'dance'
  | 'walking';

export type WorkoutFocus = 'strength' | 'cardio' | 'mobility' | 'mixed';

export interface WorkoutConstraints {
  daysPerWeek: number;
  minutesPerSession: number;
  equipment: EquipmentLevel;
  preferences: WorkoutPreference[];
  injuries?: string[];
  focus?: WorkoutFocus;
}

export interface PlannedExercise {
  exerciseId: string;
  name: string;
  hindi: string;
  category: Exercise['category'];
  sets: number;
  reps?: number;
  durationMinutes?: number;
  restSeconds: number;
  rpe?: number;
  progression?: ProgressionRule;
  notes?: string[];
}

export interface ProgressionRule {
  type: 'linear' | 'double-progression' | 'rpe-based' | 'time-based';
  parameter: 'weight' | 'reps' | 'sets' | 'duration' | 'rpe';
  increment: number;
  frequency: 'weekly' | 'biweekly' | 'monthly';
  cap?: number;
}

export interface WorkoutDay {
  day: number;
  name: string;
  focus: WorkoutFocus;
  exercises: PlannedExercise[];
  totalMinutes: number;
  estimatedBurn: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  notes: string[];
}

export interface WorkoutWeek {
  weekNumber: number;
  days: WorkoutDay[];
  progressionNotes: string[];
  deload: boolean;
}

export interface ProfileSnapshot {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: 'male' | 'female';
  activity: ActivityLevel;
  goal: Goal;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  description: string;
  durationWeeks: number;
  constraints: WorkoutConstraints;
  profileSnapshot: ProfileSnapshot;
  weeks: WorkoutWeek[];
  createdAt: string;
  version: number;
}

export interface CompletedExercise {
  exerciseId: string;
  setsCompleted: number;
  repsCompleted?: number;
  durationMinutes?: number;
  weightKg?: number;
  rpe?: number;
  notes?: string;
}

export interface DailyFeedback {
  energy: 1 | 2 | 3 | 4 | 5;
  soreness: 1 | 2 | 3 | 4 | 5;
  enjoyment: 1 | 2 | 3 | 4 | 5;
  timePressure: boolean;
  notes?: string;
}

export interface DailyWorkout {
  date: string;
  dayNumber: number;
  weekNumber: number;
  plan: WorkoutPlan;
  day: WorkoutDay;
  completed: boolean;
  actualExercises?: CompletedExercise[];
  feedback?: DailyFeedback;
}

// ============================================================================
// NUTRITION AI TYPES
// ============================================================================

export interface NutritionEstimate {
  /** Weight of everything counted */
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  perServing: boolean;
  confidence: number; // 0-1
  source: 'database' | 'calculated' | 'estimated';
  ingredientBreakdown: Array<{
    ingredient: string;
    quantity: string;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
  }>;
  /** Named foods that are not in the list. They are not counted. */
  notFound: { name: string; closest: string[] }[];
  assumptions: string[];
  warnings: string[];
}

// ============================================================================
// UNIFIED AI TYPES
// ============================================================================

export type UnifiedQueryType = 'nutrition' | 'workout' | 'combined' | 'general';

export interface UnifiedQuery {
  text: string;
  type: UnifiedQueryType;
  confidence: number;
}

export interface UnifiedResponse {
  type: UnifiedQueryType;
  text: string;
  nutrition?: NutritionEstimate;
  workout?: DailyWorkout | WorkoutPlan;
  actions?: UnifiedAction[];
  followUpQuestions?: string[];
}

export interface UnifiedAction {
  type: 'log_food' | 'start_workout' | 'view_plan' | 'generate_plan' | 'view_diary' | 'view_progress';
  label: string;
  payload?: any;
}

export interface UnifiedContext {
  profile: Profile | null;
  foodDatabase: FoodDatabaseType | null;
  currentPlan: WorkoutPlan | null;
  todaysWorkout: DailyWorkout | null;
  todaysNutrition: { kcal: number; protein: number; carbs: number; fat: number; waterMl: number };
  date: string;
}
