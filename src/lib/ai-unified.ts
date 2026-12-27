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
  UnifiedResponse,
  UnifiedAction,
  UnifiedContext,
} from '@/types';
import { estimateNutrition, MEAL_TIME, swapFood } from '@/lib/ai-nutrition';
import { getTodaysWorkout, generateWorkoutPlan, WorkoutGenerationOptions } from '@/lib/ai-workout';

// ============================================================================
// WHAT IS BEING ASKED
// ============================================================================

// Whole words only: "planet" is not a plan, and "burnt garlic rice" is not exercise
const WORKOUT =
  /\b(work ?outs?|exercis(e|es|ing)|train(ing)?|gym|run(ning)?|jog(ging)?|walk(ing)?|yoga|strength|cardio|hiit|lift(ing)?|muscles?|burn(ed|s)?|sweat|routine|program|schedule|(?<!\b(diet|meal|food|eating) )plan|squats?|push[- ]?ups?|pull[- ]?ups?|deadlifts?|bench|planks?|surya namaskar|pranayama|stretch(es|ing)?|mobility)\b/i;
const PROGRESS = /\b(progress|summary|stats|streak|goals?|targets?|on track|weight|water|so far|left|remaining|how am i)\b/i;
const NUTRITION = /\b(calories?|kcal|protein|carbs?|fats?|fib(er|re)|macros?|nutrition|eat(en|ing)?|ate|food|meals?|hungry)\b/i;

// ============================================================================
// UNIFIED AI ASSISTANT CLASS
// ============================================================================

export class UnifiedAIAssistant {
  private context: UnifiedContext;

  constructor(context: UnifiedContext) {
    this.context = context;
  }

  /** A food we can count decides it. Words like "protein" or "burn" only matter when no food was named. */
  async processQuery(text: string): Promise<UnifiedResponse> {
    const { foodDatabase } = this.context;
    const estimate = foodDatabase && (await estimateNutrition(text, foodDatabase));
    const asksWorkout = WORKOUT.test(text.replace(MEAL_TIME, ' '));

    if (estimate?.kcal) return asksWorkout ? this.handleCombinedQuery(text, estimate) : this.handleNutritionQuery(text, estimate);
    if (asksWorkout) return this.handleWorkoutQuery(text);
    if (PROGRESS.test(text)) return this.todaysSummary();

    const asksNutrition = NUTRITION.test(text);
    // A drink without calories, or a food that is not in the list
    const isFood = estimate?.ingredientBreakdown.length || estimate?.notFound.some((f) => asksNutrition || f.closest.length);
    if (isFood || (asksNutrition && !estimate)) return this.handleNutritionQuery(text, estimate);
    // "How much protein today?" names no food
    return asksNutrition ? this.todaysSummary() : this.help();
  }

  private async handleNutritionQuery(text: string, estimate: NutritionEstimate | null): Promise<UnifiedResponse> {
    if (!estimate) {
      return {
        type: 'nutrition',
        text: "I need the food database to analyze nutrition. Please make sure you've completed onboarding.",
        actions: [{ type: 'view_diary', label: 'Open Food Diary' }],
      };
    }

    // The same question again, with a dish we do have
    const closest = [...new Set(estimate.notFound.flatMap((f) => f.closest.map((dish) => swapFood(text, f.name, dish))))];
    if (!estimate.ingredientBreakdown.length) {
      const missing = estimate.notFound.map((f) => `"${f.name}"`).join(' and ');
      const many = estimate.notFound.length > 1;
      return {
        type: 'nutrition',
        text: `${missing} ${many ? 'are' : 'is'} not in the dish list, so I can't count ${many ? 'them' : 'it'}. ${
          closest.length ? 'These are the closest dishes:' : 'Try another name for it, or list what is in it, such as "2 roti and 100 g paneer".'
        }`,
        actions: [{ type: 'log_food', label: 'Browse dishes' }],
        followUpQuestions: closest,
      };
    }

    const { profile, todaysNutrition } = this.context;
    const proteinGap = (profile?.proteinTarget ?? 0) - todaysNutrition.protein;
    const over = profile ? todaysNutrition.kcal + estimate.kcal - profile.calorieTarget : 0;

    let responseText = this.formatNutritionResponse(estimate);
    
    if (proteinGap > 10) {
      responseText += `\n\n💡 You have ${Math.round(proteinGap)}g protein left today. This meal adds ${Math.round(estimate.protein)}g.`;
    }
    if (over > 0) {
      responseText += `\n⚠️ This would put you ${Math.round(over)} kcal over your target.`;
    }

    return {
      type: 'nutrition',
      text: responseText,
      nutrition: estimate,
      actions: [
        { type: 'log_food', label: 'Log This Meal', payload: { estimate, text } },
        { type: 'view_diary', label: 'View Diary' },
      ],
      followUpQuestions: closest,
    };
  }

  private async handleWorkoutQuery(text: string): Promise<UnifiedResponse> {
    // Check if asking about today's workout
    if (/\b(todays?|now|current)\b/i.test(text)) {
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
    if (/\b(create|generate|make|plan)\b/i.test(text)) {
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

  private async handleCombinedQuery(text: string, estimate: NutritionEstimate): Promise<UnifiedResponse> {
    // Both nutrition and workout mentioned
    const [nutritionResult, workoutResult] = await Promise.all([
      this.handleNutritionQuery(text, estimate),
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

  private todaysSummary(): UnifiedResponse {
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

  private help(): UnifiedResponse {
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