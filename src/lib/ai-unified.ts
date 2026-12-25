/**
 * Unified AI Assistant
 * 
 * Connects nutrition and workout intelligence into a single conversational interface.
 * Routes queries to appropriate engine and combines insights.
 */

import { FoodDatabaseType } from '@/hooks/useFoodDatabase';
import { 
  Profile, 
  WorkoutPlan, 
  DailyWorkout, 
  NutritionEstimate,
  UnifiedQueryType,
  UnifiedQuery,
  UnifiedResponse,
  UnifiedAction,
  UnifiedContext,
} from '@/types';
import { estimateNutrition, NutritionParser } from '@/lib/ai-nutrition';
import { getTodaysWorkout, generateWorkoutPlan, WorkoutGenerationOptions } from '@/lib/ai-workout';

// ============================================================================
// QUERY CLASSIFICATION
// ============================================================================

const NUTRITION_KEYWORDS = [
  'eat', 'ate', 'food', 'meal', 'calorie', 'protein', 'carb', 'fat', 'macro',
  'nutrition', 'hungry', 'recipe', 'cook', 'ingredients', 'dish', 'thali',
  'breakfast', 'lunch', 'dinner', 'snack', 'diet', 'vegan', 'vegetarian',
  'aloo', 'paratha', 'roti', 'dal', 'rice', 'chicken', 'paneer', 'biryani',
  'dosa', 'idli', 'poha', 'upma', 'chapati', 'sabzi', 'curry', 'raita',
  'katori', 'chammach', 'glass', 'cup', 'bowl', 'plate', 'serving',
];

const WORKOUT_KEYWORDS = [
  'workout', 'exercise', 'train', 'training', 'gym', 'run', 'running',
  'walk', 'walking', 'yoga', 'strength', 'cardio', 'hiit', 'lift',
  'weight', 'muscle', 'burn', 'calories burned', 'sweat', 'fit',
  'plan', 'schedule', 'routine', 'program', 'squat', 'pushup',
  'push up', 'pullup', 'pull up', 'deadlift', 'bench', 'plank',
  'surya namaskar', 'pranayama', 'stretch', 'mobility',
];

function classifyQuery(text: string): UnifiedQuery {
  const lower = text.toLowerCase();
  
  let nutritionScore = 0;
  let workoutScore = 0;
  
  for (const kw of NUTRITION_KEYWORDS) {
    if (lower.includes(kw)) nutritionScore += kw.length;
  }
  for (const kw of WORKOUT_KEYWORDS) {
    if (lower.includes(kw)) workoutScore += kw.length;
  }
  
  if (nutritionScore > workoutScore * 1.5) {
    return { text, type: 'nutrition', confidence: Math.min(0.9, nutritionScore / 100) };
  }
  if (workoutScore > nutritionScore * 1.5) {
    return { text, type: 'workout', confidence: Math.min(0.9, workoutScore / 100) };
  }
  if (nutritionScore > 0 && workoutScore > 0) {
    return { text, type: 'combined', confidence: Math.min(0.8, (nutritionScore + workoutScore) / 150) };
  }
  return { text, type: 'general', confidence: 0.3 };
}

// ============================================================================
// UNIFIED AI ASSISTANT CLASS
// ============================================================================

export class UnifiedAIAssistant {
  private context: UnifiedContext;
  private nutritionParser: NutritionParser | null = null;

  constructor(context: UnifiedContext) {
    this.context = context;
    if (context.foodDatabase) {
      this.nutritionParser = new NutritionParser({
        database: context.foodDatabase,
        userDiet: context.profile?.diet === 'eggetarian' ? 'egg' : (context.profile?.diet ?? 'veg'),
      });
    }
  }

  async processQuery(queryText: string): Promise<UnifiedResponse> {
    const query = classifyQuery(queryText);
    
    switch (query.type) {
      case 'nutrition':
        return this.handleNutritionQuery(queryText);
      case 'workout':
        return this.handleWorkoutQuery(queryText);
      case 'combined':
        return this.handleCombinedQuery(queryText);
      default:
        return this.handleGeneralQuery(queryText);
    }
  }

  private async handleNutritionQuery(text: string): Promise<UnifiedResponse> {
    if (!this.nutritionParser || !this.context.foodDatabase) {
      return {
        type: 'nutrition',
        text: "I need the food database to analyze nutrition. Please make sure you've completed onboarding.",
        actions: [{ type: 'view_diary', label: 'Open Food Diary' }],
      };
    }

    const estimate = await estimateNutrition(text, this.context.foodDatabase, 
      this.context.profile?.diet === 'eggetarian' ? 'egg' : (this.context.profile?.diet ?? 'veg'));

    if (!estimate.ingredientBreakdown.length) {
      return {
        type: 'nutrition',
        text: 'Which food do you mean? Name it with an amount, such as "2 roti" or "100 g paneer".',
      };
    }

    const proteinGap = (this.context.profile?.proteinTarget ?? 0) - this.context.todaysNutrition.protein;
    const calGap = (this.context.profile?.calorieTarget ?? 0) - this.context.todaysNutrition.kcal;

    let responseText = this.formatNutritionResponse(estimate);
    
    if (proteinGap > 10) {
      responseText += `\n\n💡 You have ${Math.round(proteinGap)}g protein left today. This meal adds ${Math.round(estimate.protein)}g.`;
    }
    if (calGap < 0) {
      responseText += `\n⚠️ This would put you ${Math.abs(Math.round(calGap))} kcal over your target.`;
    }

    return {
      type: 'nutrition',
      text: responseText,
      nutrition: estimate,
      actions: [
        { type: 'log_food', label: 'Log This Meal', payload: { estimate, text } },
        { type: 'view_diary', label: 'View Diary' },
      ],
    };
  }

  private async handleWorkoutQuery(text: string): Promise<UnifiedResponse> {
    const lower = text.toLowerCase();
    
    // Check if asking about today's workout
    if (lower.includes('today') || lower.includes('now') || lower.includes('current')) {
      if (this.context.todaysWorkout) {
        return this.formatTodaysWorkout(this.context.todaysWorkout);
      } else if (this.context.currentPlan) {
        return {
          type: 'workout',
          text: "You have a plan but today is a rest day. Want to see the full plan or generate a new one?",
          actions: [
            { type: 'view_plan', label: 'View Full Plan' },
            { type: 'generate_plan', label: 'Generate New Plan' },
          ],
        };
      } else {
        return {
          type: 'workout',
          text: "You don't have a workout plan yet. I can create one based on your goals and schedule.",
          actions: [{ type: 'generate_plan', label: 'Create Workout Plan' }],
        };
      }
    }

    // Check if asking to generate a plan
    if (lower.includes('create') || lower.includes('generate') || lower.includes('make') || lower.includes('plan')) {
      if (!this.context.profile) {
        return {
          type: 'workout',
          text: "Complete your profile first so I can create a personalized plan.",
          actions: [{ type: 'view_progress', label: 'Complete Profile' }],
        };
      }
      
      // Generate a basic plan
      const options: WorkoutGenerationOptions = {
        constraints: {
          daysPerWeek: 3,
          minutesPerSession: 30,
          equipment: 'none',
          preferences: [],
          focus: 'mixed',
        },
        profile: this.context.profile,
      };
      
      const plan = generateWorkoutPlan(options, 4);
      
      return {
        type: 'workout',
        text: `I've created a 4-week ${plan.constraints.daysPerWeek}-day plan with ${plan.constraints.minutesPerSession}min sessions. It focuses on ${plan.constraints.focus} training with ${plan.constraints.equipment === 'none' ? 'no equipment' : plan.constraints.equipment === 'basic' ? 'basic equipment' : 'full gym access'}.`,
        workout: plan,
        actions: [
          { type: 'view_plan', label: 'View Full Plan', payload: plan },
          { type: 'start_workout', label: 'Start Week 1' },
        ],
        followUpQuestions: [
          'Can you make it 4 days instead of 3?',
          'I only have 20 minutes',
          'Focus more on strength',
        ],
      };
    }

    // General workout questions
    if (this.context.currentPlan) {
      return {
        type: 'workout',
        text: `You're on "${this.context.currentPlan.name}" (Week ${this.context.currentPlan.weeks.length} of ${this.context.currentPlan.durationWeeks}). Want to see today's workout or the full plan?`,
        actions: [
          { type: 'start_workout', label: "Today's Workout" },
          { type: 'view_plan', label: 'View Full Plan' },
        ],
        followUpQuestions: [
          'How do I progress this plan?',
          'What if I miss a day?',
          'Can I swap exercises?',
        ],
      };
    }

    return {
      type: 'workout',
      text: "I can help with workouts! Ask me about today's session, create a new plan, or get exercise guidance.",
      actions: [{ type: 'generate_plan', label: 'Create Workout Plan' }],
    };
  }

  private async handleCombinedQuery(text: string): Promise<UnifiedResponse> {
    // Both nutrition and workout mentioned
    const [nutritionResult, workoutResult] = await Promise.all([
      this.handleNutritionQuery(text),
      this.handleWorkoutQuery(text),
    ]);

    return {
      type: 'combined',
      text: `**Nutrition:** ${nutritionResult.text}\n\n**Workout:** ${workoutResult.text}`,
      nutrition: nutritionResult.nutrition,
      workout: workoutResult.workout as DailyWorkout | WorkoutPlan | undefined,
      actions: [
        ...(nutritionResult.actions || []),
        ...(workoutResult.actions || []),
      ],
    };
  }

  private async handleGeneralQuery(text: string): Promise<UnifiedResponse> {
    const lower = text.toLowerCase();
    
    // Progress/summary queries
    if (lower.includes('progress') || lower.includes('summary') || lower.includes('how am i') || lower.includes('stats')) {
      const { kcal, protein, carbs, fat, waterMl } = this.context.todaysNutrition;
      const target = this.context.profile?.calorieTarget ?? 0;
      const pTarget = this.context.profile?.proteinTarget ?? 0;
      
      return {
        type: 'general',
        text: `**Today's Summary**\n• Calories: ${kcal}/${target} (${Math.round(kcal/target*100)}%)\n• Protein: ${protein}g/${pTarget}g (${Math.round(protein/pTarget*100)}%)\n• Carbs: ${carbs}g • Fat: ${fat}g\n• Water: ${waterMl}ml`,
        actions: [
          { type: 'view_progress', label: 'View Progress' },
          { type: 'view_diary', label: 'View Diary' },
        ],
        followUpQuestions: [
          'Am I on track this week?',
          'Show my weight trend',
          'How many workouts this week?',
        ],
      };
    }

    // Default helpful response
    return {
      type: 'general',
      text: "I'm your DesiFuel AI assistant. I can help with:\n\n🍽️ **Nutrition**: \"2 aloo paratha with dahi\" → instant macros\n💪 **Workouts**: Create plans, log exercises, track progress\n📊 **Progress**: Daily/weekly summaries, streaks, trends\n\nWhat would you like to do?",
      actions: [
        { type: 'log_food', label: 'Log Food' },
        { type: 'start_workout', label: 'Log Workout' },
        { type: 'view_progress', label: 'View Progress' },
      ],
      followUpQuestions: [
        'Create a workout plan for me',
        'How many calories in chicken biryani?',
        'Am I hitting my protein goal?',
      ],
    };
  }

  private formatNutritionResponse(estimate: NutritionEstimate): string {
    const confidenceEmoji = estimate.confidence > 0.7 ? '✅' : estimate.confidence > 0.4 ? '⚠️' : '❓';
    
    return `${confidenceEmoji} **Nutrition Estimate** (${Math.round(estimate.confidence * 100)}% confident)\n\n` +
      `🔥 **${estimate.kcal} kcal** | 🥩 **${Math.round(estimate.protein)}g protein** | 🍚 **${Math.round(estimate.carbs)}g carbs** | 🥑 **${Math.round(estimate.fat)}g fat**\n\n` +
      `*${estimate.ingredientBreakdown.map(i => `• ${i.ingredient}: ${i.kcal} kcal, ${i.protein}g P, ${i.carbs}g C, ${i.fat}g F`).join('\n')}*`;
  }

  private formatTodaysWorkout(workout: DailyWorkout): UnifiedResponse {
    const exercises = workout.day.exercises.map((ex, i) => 
      `${i + 1}. ${ex.name}: ${ex.sets}×${ex.reps || ex.durationMinutes + 'min'} (RPE ${ex.rpe})`
    ).join('\n');

    return {
      type: 'workout',
      text: `**Today's Workout** (${workout.day.name} - ${workout.day.focus})\n\n${exercises}\n\n⏱️ ~${Math.round(workout.day.totalMinutes)}min | 🔥 ~${workout.day.estimatedBurn} kcal`,
      workout,
      actions: [
        { type: 'start_workout', label: 'Start Workout' },
        { type: 'view_plan', label: 'View Full Plan' },
      ],
      followUpQuestions: [
        'What if I only have 20 minutes?',
        'Can I swap an exercise?',
        'How do I track RPE?',
      ],
    };
  }
}

// ============================================================================
// CONVENIENCE FUNCTION
// ============================================================================

export function createUnifiedAI(context: UnifiedContext): UnifiedAIAssistant {
  return new UnifiedAIAssistant(context);
}