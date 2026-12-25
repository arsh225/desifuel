/**
 * AI Workout Intelligence Engine
 * 
 * Rule-based workout plan generator with progressive overload,
 * equipment constraints, and daily workout assistance.
 * No ML - pure deterministic logic for reliability and explainability.
 */

import { dateKey } from '@/store';
import { EXERCISES } from '@/data/exercises';
import { 
  Profile, 
  ActivityLevel, 
  Goal, 
  Exercise,
  EquipmentLevel, 
  WorkoutPreference, 
  WorkoutFocus, 
  WorkoutConstraints, 
  WorkoutPlan, 
  WorkoutWeek, 
  WorkoutDay, 
  PlannedExercise, 
  ProgressionRule, 
  ProfileSnapshot, 
  CompletedExercise, 
  DailyFeedback, 
  DailyWorkout 
} from '@/types';

// ============================================================================
// LOCAL TYPES
// ============================================================================

export interface WorkoutGenerationOptions {
  constraints: WorkoutConstraints;
  profile: Profile;
  existingPlan?: WorkoutPlan;
  currentWeek?: number;
}

// ============================================================================
// EQUIPMENT MAPPING
// ============================================================================

const EXERCISE_EQUIPMENT: Record<string, EquipmentLevel> = {
  // Yoga & Pranayam - none needed
  'surya-namaskar': 'none',
  'hatha-yoga': 'none',
  'power-yoga': 'none',
  'pranayama': 'none',
  'meditation': 'none',
  'stretching': 'none',
  
  // Cardio - mostly none, some basic
  'walk': 'none',
  'jog': 'none',
  'run': 'none',
  'cycling': 'basic',       // needs bike
  'swimming': 'full',       // needs pool
  'skipping': 'basic',      // needs rope
  'stair-climb': 'none',
  'bollywood-dance': 'none',
  
  // Strength - varies
  'weight-training': 'full',
  'bodyweight': 'none',
  'pushups': 'none',
  'squats': 'none',
  'plank': 'none',
  'kettlebell': 'basic',
  'resistance-band': 'basic',
  
  // Sports - mostly full
  'badminton': 'full',
  'cricket': 'full',
  'football': 'full',
  'table-tennis': 'full',
  'kabaddi': 'none',
  'kho-kho': 'none',
  'tennis': 'full',
  'basketball': 'full',
  
  // Home workouts - mostly none/basic
  'burpees': 'none',
  'mountain-climbers': 'none',
  'hiit': 'none',
  'aerobics': 'none',
  'zumba': 'none',
  'pilates': 'none',
};

// ============================================================================
// EXERCISE TAGS FOR FILTERING
// ============================================================================

const EXERCISE_TAGS: Record<string, string[]> = {
  'surya-namaskar': ['full-body', 'warmup', 'mobility', 'morning'],
  'hatha-yoga': ['mobility', 'recovery', 'beginner', 'flexibility'],
  'power-yoga': ['strength', 'core', 'intermediate'],
  'pranayama': ['breathing', 'recovery', 'stress-relief'],
  'meditation': ['mental', 'recovery', 'stress-relief'],
  'stretching': ['mobility', 'recovery', 'flexibility', 'cooldown'],
  
  'walk': ['cardio', 'beginner', 'low-impact', 'fat-burn'],
  'jog': ['cardio', 'intermediate', 'endurance'],
  'run': ['cardio', 'advanced', 'high-impact', 'endurance'],
  'cycling': ['cardio', 'low-impact', 'legs', 'endurance'],
  'swimming': ['cardio', 'full-body', 'low-impact', 'recovery'],
  'skipping': ['cardio', 'hiit', 'coordination', 'calves'],
  'stair-climb': ['cardio', 'legs', 'glutes', 'high-intensity'],
  'bollywood-dance': ['cardio', 'fun', 'full-body', 'coordination'],
  
  'weight-training': ['strength', 'hypertrophy', 'progressive-overload', 'full-body'],
  'bodyweight': ['strength', 'beginner', 'no-equipment', 'full-body'],
  'pushups': ['strength', 'push', 'chest', 'triceps', 'core'],
  'squats': ['strength', 'legs', 'glutes', 'compound'],
  'plank': ['core', 'stability', 'isometric'],
  'kettlebell': ['strength', 'power', 'full-body', 'conditioning'],
  'resistance-band': ['strength', 'rehab', 'beginner', 'portable'],
  
  'badminton': ['sports', 'cardio', 'agility', 'fun'],
  'cricket': ['sports', 'skill', 'team'],
  'football': ['sports', 'cardio', 'team', 'legs'],
  'table-tennis': ['sports', 'reflexes', 'coordination'],
  'kabaddi': ['sports', 'cardio', 'strength', 'traditional'],
  'kho-kho': ['sports', 'cardio', 'agility', 'traditional'],
  'tennis': ['sports', 'cardio', 'upper-body', 'coordination'],
  'basketball': ['sports', 'cardio', 'team', 'legs'],
  
  'burpees': ['hiit', 'full-body', 'advanced', 'conditioning'],
  'mountain-climbers': ['hiit', 'core', 'cardio', 'shoulders'],
  'hiit': ['hiit', 'cardio', 'time-efficient', 'metabolic'],
  'aerobics': ['cardio', 'fun', 'coordination', 'beginner'],
  'zumba': ['cardio', 'dance', 'fun', 'full-body'],
  'pilates': ['core', 'mobility', 'posture', 'low-impact'],
};

// ============================================================================
// DIFFICULTY & PROGRESSION DEFAULTS
// ============================================================================

const EXERCISE_DEFAULTS: Record<string, {
  beginnerSets: number;
  intermediateSets: number;
  advancedSets: number;
  beginnerReps: string;       // e.g., "8-12" or "30-45s"
  intermediateReps: string;
  advancedReps: string;
  restSeconds: number;
  baseRPE: number;
}> = {
  'surya-namaskar': { beginnerSets: 3, intermediateSets: 5, advancedSets: 8, beginnerReps: 'rounds', intermediateReps: 'rounds', advancedReps: 'rounds', restSeconds: 30, baseRPE: 5 },
  'hatha-yoga': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '20-30min', intermediateReps: '30-45min', advancedReps: '45-60min', restSeconds: 0, baseRPE: 3 },
  'power-yoga': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '20min', intermediateReps: '30min', advancedReps: '45min', restSeconds: 0, baseRPE: 6 },
  'pranayama': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '5-10min', intermediateReps: '10-15min', advancedReps: '15-20min', restSeconds: 0, baseRPE: 2 },
  'meditation': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '5-10min', intermediateReps: '15-20min', advancedReps: '20-30min', restSeconds: 0, baseRPE: 1 },
  'stretching': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '10-15min', intermediateReps: '15-20min', advancedReps: '20min', restSeconds: 0, baseRPE: 2 },
  
  'walk': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '20-30min', intermediateReps: '30-45min', advancedReps: '45-60min', restSeconds: 0, baseRPE: 3 },
  'jog': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '15-20min', intermediateReps: '25-35min', advancedReps: '40-50min', restSeconds: 0, baseRPE: 5 },
  'run': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '10-15min', intermediateReps: '20-30min', advancedReps: '30-45min', restSeconds: 0, baseRPE: 7 },
  'cycling': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '20-30min', intermediateReps: '30-45min', advancedReps: '45-60min', restSeconds: 0, baseRPE: 4 },
  'swimming': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '20-30min', intermediateReps: '30-45min', advancedReps: '45-60min', restSeconds: 0, baseRPE: 5 },
  'skipping': { beginnerSets: 3, intermediateSets: 5, advancedSets: 8, beginnerReps: '30-60s', intermediateReps: '60-90s', advancedReps: '2-3min', restSeconds: 60, baseRPE: 7 },
  'stair-climb': { beginnerSets: 3, intermediateSets: 5, advancedSets: 8, beginnerReps: '2-3min', intermediateReps: '5-7min', advancedReps: '10-15min', restSeconds: 60, baseRPE: 7 },
  'bollywood-dance': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '20-30min', intermediateReps: '30-45min', advancedReps: '45-60min', restSeconds: 0, baseRPE: 5 },
  
  'weight-training': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '8-12', intermediateReps: '6-10', advancedReps: '4-8', restSeconds: 90, baseRPE: 7 },
  'bodyweight': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '8-15', intermediateReps: '10-20', advancedReps: '15-25', restSeconds: 60, baseRPE: 6 },
  'pushups': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '5-12', intermediateReps: '10-20', advancedReps: '20-30', restSeconds: 60, baseRPE: 7 },
  'squats': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '10-15', intermediateReps: '15-25', advancedReps: '20-30', restSeconds: 60, baseRPE: 7 },
  'plank': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '20-40s', intermediateReps: '45-60s', advancedReps: '60-90s', restSeconds: 45, baseRPE: 6 },
  'kettlebell': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '8-12', intermediateReps: '10-15', advancedReps: '12-20', restSeconds: 60, baseRPE: 7 },
  'resistance-band': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '10-15', intermediateReps: '12-20', advancedReps: '15-25', restSeconds: 45, baseRPE: 5 },
  
  'badminton': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '30-45min', intermediateReps: '45-60min', advancedReps: '60-90min', restSeconds: 0, baseRPE: 5 },
  'cricket': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '60-90min', intermediateReps: '90-120min', advancedReps: '120min+', restSeconds: 0, baseRPE: 4 },
  'football': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '45-60min', intermediateReps: '60-90min', advancedReps: '90min', restSeconds: 0, baseRPE: 7 },
  'table-tennis': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '30-45min', intermediateReps: '45-60min', advancedReps: '60-90min', restSeconds: 0, baseRPE: 4 },
  'kabaddi': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '30-45min', intermediateReps: '45-60min', advancedReps: '60min', restSeconds: 0, baseRPE: 7 },
  'kho-kho': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '30-45min', intermediateReps: '45-60min', advancedReps: '60min', restSeconds: 0, baseRPE: 6 },
  'tennis': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '45-60min', intermediateReps: '60-90min', advancedReps: '90min+', restSeconds: 0, baseRPE: 6 },
  'basketball': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '45-60min', intermediateReps: '60-90min', advancedReps: '90min', restSeconds: 0, baseRPE: 7 },
  
  'burpees': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '5-8', intermediateReps: '8-12', advancedReps: '12-15', restSeconds: 60, baseRPE: 8 },
  'mountain-climbers': { beginnerSets: 3, intermediateSets: 4, advancedSets: 5, beginnerReps: '30-45s', intermediateReps: '45-60s', advancedReps: '60-90s', restSeconds: 45, baseRPE: 7 },
  'hiit': { beginnerSets: 4, intermediateSets: 6, advancedSets: 8, beginnerReps: '20s/10s', intermediateReps: '30s/15s', advancedReps: '40s/20s', restSeconds: 0, baseRPE: 8 },
  'aerobics': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '20-30min', intermediateReps: '30-40min', advancedReps: '40-50min', restSeconds: 0, baseRPE: 5 },
  'zumba': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '30-45min', intermediateReps: '45-60min', advancedReps: '60min', restSeconds: 0, baseRPE: 6 },
  'pilates': { beginnerSets: 1, intermediateSets: 1, advancedSets: 1, beginnerReps: '20-30min', intermediateReps: '30-45min', advancedReps: '45-60min', restSeconds: 0, baseRPE: 4 },
};

// ============================================================================
// MAIN WORKOUT PLANNER CLASS
// ============================================================================

export class WorkoutPlanner {
  private constraints: WorkoutConstraints;
  private profile: Profile;
  private availableExercises: Exercise[];
  private userLevel: 'beginner' | 'intermediate' | 'advanced';

  constructor(options: WorkoutGenerationOptions) {
    this.constraints = options.constraints;
    this.profile = options.profile;
    this.userLevel = this.determineUserLevel();
    this.availableExercises = this.filterExercises();
  }

  private determineUserLevel(): 'beginner' | 'intermediate' | 'advanced' {
    // Based on activity level and goal
    if (this.profile.activity === 'sedentary' || this.profile.activity === 'light') {
      return 'beginner';
    }
    if (this.profile.activity === 'moderate') {
      return 'intermediate';
    }
    return 'advanced';
  }

  private filterExercises(): Exercise[] {
    return EXERCISES.filter(ex => {
      // Equipment filter
      const required = EXERCISE_EQUIPMENT[ex.id] || 'none';
      const equipmentOrder: EquipmentLevel[] = ['none', 'basic', 'full'];
      if (equipmentOrder.indexOf(required) > equipmentOrder.indexOf(this.constraints.equipment)) {
        return false;
      }

      // Injury filter
      if (this.constraints.injuries) {
        const tags = EXERCISE_TAGS[ex.id] || [];
        const injuryConflicts: Record<string, string[]> = {
          'knee': ['jump', 'squat', 'lunge', 'run', 'stair'],
          'back': ['deadlift', 'bent-over', 'heavy-lift', 'burpees'],
          'shoulder': ['push', 'press', 'overhead', 'pushups', 'burpees'],
          'wrist': ['pushups', 'plank', 'weight-training', 'yoga'],
          'ankle': ['run', 'jump', 'skip', 'stair'],
        };
        for (const injury of this.constraints.injuries) {
          const conflicts = injuryConflicts[injury] || [];
          if (conflicts.some(c => tags.some(t => t.includes(c)) || ex.name.toLowerCase().includes(c))) {
            return false;
          }
        }
      }

      // Preference filter (soft - we prefer but don't require)
      // This is handled in selection scoring

      return true;
    });
  }

  private scoreExercise(ex: Exercise, focus: WorkoutFocus, dayIndex: number): number {
    const tags = EXERCISE_TAGS[ex.id] || [];
    let score = 0;

    // Focus alignment
    const focusTags: Record<WorkoutFocus, string[]> = {
      strength: ['strength', 'hypertrophy', 'compound', 'push', 'pull', 'legs'],
      cardio: ['cardio', 'endurance', 'hiit', 'metabolic'],
      mobility: ['mobility', 'flexibility', 'recovery', 'stretch', 'yoga'],
      mixed: ['full-body', 'strength', 'cardio'],
    };
    const preferredTags = focusTags[focus] || [];
    score += tags.filter(t => preferredTags.includes(t)).length * 10;

    // Preference alignment
    if (this.constraints.preferences) {
      const prefTags: Record<WorkoutPreference, string[]> = {
        yoga: ['yoga', 'mobility', 'stretch'],
        bodyweight: ['bodyweight', 'no-equipment'],
        weights: ['weight-training', 'strength', 'hypertrophy'],
        hiit: ['hiit', 'high-intensity', 'metabolic'],
        running: ['run', 'jog', 'cardio'],
        cycling: ['cycling', 'bike'],
        sports: ['sports', 'team', 'skill'],
        dance: ['dance', 'zumba', 'bollywood'],
        walking: ['walk', 'low-impact'],
      };
      for (const pref of this.constraints.preferences) {
        const pTags = prefTags[pref] || [];
        score += tags.filter(t => pTags.includes(t)).length * 5;
      }
    }

    // Level appropriateness
    const difficultyTags = {
      beginner: ['beginner', 'low-impact', 'recovery'],
      intermediate: ['intermediate'],
      advanced: ['advanced', 'high-intensity', 'high-impact'],
    };
    const avoidTags = difficultyTags[this.userLevel === 'beginner' ? 'advanced' : this.userLevel === 'intermediate' ? 'advanced' : 'beginner'] || [];
    score -= tags.filter(t => avoidTags.includes(t)).length * 5;

    // Variety bonus (avoid same exercise too often in a week)
    // This would need week context - simplified here

    return score;
  }

  private selectExercisesForDay(
    focus: WorkoutFocus,
    targetMinutes: number,
    dayIndex: number,
    usedThisWeek: Set<string>
  ): PlannedExercise[] {
    const scored = this.availableExercises
      .filter(ex => !usedThisWeek.has(ex.id) || this.availableExercises.length < this.constraints.daysPerWeek * 3)
      .map(ex => ({
        ex,
        score: this.scoreExercise(ex, focus, dayIndex),
        defaults: EXERCISE_DEFAULTS[ex.id] || { 
          beginnerSets: 3, intermediateSets: 3, advancedSets: 3,
          beginnerReps: '8-12', intermediateReps: '8-12', advancedReps: '8-12',
          restSeconds: 60, baseRPE: 6
        }
      }))
      .sort((a, b) => b.score - a.score);

    // Select exercises to fill target time
    const selected: PlannedExercise[] = [];
    let totalMinutes = 0;
    const maxExercises = Math.min(6, Math.max(2, Math.floor(targetMinutes / 10)));

    for (const { ex, defaults } of scored) {
      if (selected.length >= maxExercises) break;
      if (totalMinutes >= targetMinutes * 0.9) break;

      const levelKey = `${this.userLevel}Sets` as 'beginnerSets' | 'intermediateSets' | 'advancedSets';
      const repsKey = `${this.userLevel}Reps` as 'beginnerReps' | 'intermediateReps' | 'advancedReps';
      const sets = defaults[levelKey] || 3;
      const reps = defaults[repsKey] || '8-12';
      const restSeconds = defaults.restSeconds;
      const baseRPE = defaults.baseRPE;

      // Estimate time for this exercise
      let exerciseMinutes = 0;
      const isTimed = typeof reps === 'string' && (reps.includes('min') || reps.includes('s'));
      
      if (isTimed) {
        // Parse time like "20-30min" or "30-60s"
        const match = reps.match(/(\d+)[-–](\d+)(min|s)/);
        if (match) {
          const avg = (parseInt(match[1]) + parseInt(match[2])) / 2;
          exerciseMinutes = match[3] === 'min' ? avg : avg / 60;
        } else {
          exerciseMinutes = 10; // default
        }
        exerciseMinutes *= sets;
      } else {
        // Strength: ~45-60s per set + rest
        exerciseMinutes = sets * (1 + restSeconds / 60);
      }

      if (totalMinutes + exerciseMinutes > targetMinutes * 1.1 && selected.length >= 2) {
        continue; // skip if would exceed time significantly
      }

      // Determine progression rule
      const progression = this.generateProgressionRule(ex, this.userLevel);

      selected.push({
        exerciseId: ex.id,
        name: ex.name,
        hindi: ex.hindi,
        category: ex.category,
        sets,
        reps: isTimed ? undefined : this.parseRepRange(reps)[1],
        durationMinutes: isTimed ? exerciseMinutes / sets : undefined,
        restSeconds,
        rpe: baseRPE,
        progression,
        notes: this.generateExerciseNotes(ex, this.userLevel),
      });

      totalMinutes += exerciseMinutes;
      usedThisWeek.add(ex.id);
    }

    // Ensure minimum exercises
    if (selected.length < 2 && scored.length > 0) {
      // Add a second exercise
      for (const { ex, defaults } of scored) {
        if (!selected.find(s => s.exerciseId === ex.id)) {
          const levelKey = `${this.userLevel}Sets` as 'beginnerSets' | 'intermediateSets' | 'advancedSets';
          const repsKey = `${this.userLevel}Reps` as 'beginnerReps' | 'intermediateReps' | 'advancedReps';
          selected.push({
            exerciseId: ex.id,
            name: ex.name,
            hindi: ex.hindi,
            category: ex.category,
            sets: defaults[levelKey] || 3,
            reps: this.parseRepRange(defaults[repsKey] || '8-12')[1],
            restSeconds: defaults.restSeconds,
            rpe: defaults.baseRPE,
            progression: this.generateProgressionRule(ex, this.userLevel),
            notes: this.generateExerciseNotes(ex, this.userLevel),
          });
          break;
        }
      }
    }

    return selected;
  }

  private parseRepRange(range: string): [number, number] {
    const match = range.match(/(\d+)[-–](\d+)/);
    if (match) return [parseInt(match[1]), parseInt(match[2])];
    const single = parseInt(range);
    if (!isNaN(single)) return [single, single];
    return [8, 12];
  }

  private generateProgressionRule(ex: Exercise, level: 'beginner' | 'intermediate' | 'advanced'): ProgressionRule {
    const tags = EXERCISE_TAGS[ex.id] || [];
    const isStrength = tags.includes('strength') || tags.includes('hypertrophy');
    const isCardio = tags.includes('cardio') || tags.includes('endurance') || tags.includes('hiit');
    const isTimed = tags.includes('yoga') || tags.includes('mobility') || isCardio;

    if (isStrength) {
      return {
        type: 'double-progression',
        parameter: 'reps',
        increment: 1,
        frequency: 'weekly',
        cap: level === 'beginner' ? 15 : level === 'intermediate' ? 12 : 10,
      };
    }

    if (isCardio && !isTimed) {
      return {
        type: 'time-based',
        parameter: 'duration',
        increment: 5, // minutes
        frequency: 'biweekly',
        cap: 60,
      };
    }

    if (isTimed) {
      return {
        type: 'time-based',
        parameter: 'duration',
        increment: 5,
        frequency: 'biweekly',
        cap: level === 'beginner' ? 30 : level === 'intermediate' ? 45 : 60,
      };
    }

    return {
      type: 'rpe-based',
      parameter: 'rpe',
      increment: 0.5,
      frequency: 'weekly',
      cap: 9,
    };
  }

  private generateExerciseNotes(ex: Exercise, level: 'beginner' | 'intermediate' | 'advanced'): string[] {
    const notes: string[] = [];
    const tags = EXERCISE_TAGS[ex.id] || [];

    if (level === 'beginner') {
      notes.push('Focus on form over intensity');
      if (tags.includes('strength')) notes.push('Start with bodyweight or light weight');
      if (tags.includes('hiit')) notes.push('Modify intensity as needed - walk instead of run');
    }

    if (tags.includes('yoga') || tags.includes('mobility')) {
      notes.push('Breathe deeply, never force a stretch');
    }
    if (tags.includes('core')) {
      notes.push('Keep core engaged throughout');
    }
    if (tags.includes('compound')) {
      notes.push('Compound movement - prioritize this exercise');
    }

    return notes;
  }

  private determineFocusForDay(dayIndex: number, totalDays: number): WorkoutFocus {
    const { focus } = this.constraints;
    if (focus && focus !== 'mixed') return focus;

    // Default mixed split
    if (totalDays <= 2) return 'mixed';
    if (totalDays === 3) {
      // Full body, cardio, mobility
      return ['strength', 'cardio', 'mobility'][dayIndex % 3] as WorkoutFocus;
    }
    if (totalDays === 4) {
      // Upper, Lower, Cardio, Mobility
      return ['strength', 'strength', 'cardio', 'mobility'][dayIndex % 4] as WorkoutFocus;
    }
    if (totalDays === 5) {
      // Push, Pull, Legs, Cardio, Mobility
      return ['strength', 'strength', 'strength', 'cardio', 'mobility'][dayIndex % 5] as WorkoutFocus;
    }
    // 6-7 days: PPL + Cardio + Mobility + Active Recovery
    const pattern: WorkoutFocus[] = ['strength', 'strength', 'strength', 'cardio', 'mobility', 'mixed', 'mobility'];
    return pattern[dayIndex % pattern.length];
  }

  private calculateBurn(day: WorkoutDay): number {
    return day.exercises.reduce((total, ex) => {
      const exercise = EXERCISES.find(e => e.id === ex.exerciseId);
      if (!exercise) return total;
      const minutes = ex.durationMinutes || (ex.sets * (1 + ex.restSeconds / 60));
      // MET * 3.5 * weight * minutes / 200
      return total + Math.round((exercise.met * 3.5 * this.profile.weightKg * minutes) / 200);
    }, 0);
  }

  private getDifficultyLabel(exercises: PlannedExercise[]): 'beginner' | 'intermediate' | 'advanced' {
    const avgRPE = exercises.reduce((sum, e) => sum + (e.rpe || 6), 0) / exercises.length;
    if (avgRPE <= 5) return 'beginner';
    if (avgRPE <= 7) return 'intermediate';
    return 'advanced';
  }

  /**
   * Generate a complete workout plan
   */
  generatePlan(weeks: number = 4): WorkoutPlan {
    const planWeeks: WorkoutWeek[] = [];
    const usedExercises = new Set<string>();

    for (let w = 1; w <= weeks; w++) {
      const isDeload = w % 4 === 0 && weeks > 3;
      const weekDays: WorkoutDay[] = [];
      const progressionNotes: string[] = [];

      for (let d = 0; d < this.constraints.daysPerWeek; d++) {
        const focus = this.determineFocusForDay(d, this.constraints.daysPerWeek);
        const dayName = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][d % 7];

        // Reset used exercises each week for variety, but track within week
        const usedThisWeek = new Set<string>();
        
        const exercises = this.selectExercisesForDay(
          focus,
          this.constraints.minutesPerSession,
          d,
          usedThisWeek
        );

        const day: WorkoutDay = {
          day: d + 1,
          name: dayName,
          focus,
          exercises,
          totalMinutes: exercises.reduce((sum, e) => 
            sum + (e.durationMinutes || e.sets * (1 + e.restSeconds / 60)), 0
          ),
          estimatedBurn: 0, // will calculate after
          difficulty: this.getDifficultyLabel(exercises),
          notes: this.generateDayNotes(focus, exercises, this.userLevel),
        };

        day.estimatedBurn = this.calculateBurn(day);
        weekDays.push(day);
      }

      // Add progression notes for this week
      if (w > 1) {
        progressionNotes.push(`Week ${w}: Increase reps/weight per progression rules`);
        if (w % 2 === 0) progressionNotes.push('Consider adding 1 set to main exercises');
      }
      if (isDeload) {
        progressionNotes.push('Deload week: reduce volume by 40-50%, maintain intensity');
      }

      planWeeks.push({
        weekNumber: w,
        days: weekDays,
        progressionNotes,
        deload: isDeload,
      });
    }

    const profileSnapshot: ProfileSnapshot = {
      weightKg: this.profile.weightKg,
      heightCm: this.profile.heightCm,
      age: this.profile.age,
      sex: this.profile.sex,
      activity: this.profile.activity,
      goal: this.profile.goal,
    };

    return {
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: this.generatePlanName(),
      description: this.generatePlanDescription(weeks),
      durationWeeks: weeks,
      constraints: this.constraints,
      profileSnapshot,
      weeks: planWeeks,
      createdAt: new Date().toISOString(),
      version: 1,
    };
  }

  private generatePlanName(): string {
    const focusLabels: Record<WorkoutFocus, string> = {
      strength: 'Strength',
      cardio: 'Cardio',
      mobility: 'Mobility',
      mixed: 'Balanced',
    };
    const focus = this.constraints.focus || 'mixed';
    return `${focusLabels[focus]} Plan - ${this.constraints.daysPerWeek} Days/Week`;
  }

  private generatePlanDescription(weeks: number): string {
    const equipmentLabels: Record<EquipmentLevel, string> = {
      none: 'no equipment',
      basic: 'basic equipment (bands, rope, etc.)',
      full: 'full gym access',
    };
    return `${weeks}-week ${this.constraints.daysPerWeek}-day plan with ${this.constraints.minutesPerSession}min sessions using ${equipmentLabels[this.constraints.equipment]}. Designed for ${this.userLevel} level.`;
  }

  private generateDayNotes(focus: WorkoutFocus, exercises: PlannedExercise[], level: string): string[] {
    const notes: string[] = [];
    
    switch (focus) {
      case 'strength':
        notes.push('Prioritize compound movements first');
        notes.push('Rest 2-3 min between heavy sets');
        break;
      case 'cardio':
        notes.push('Maintain steady effort - you should be able to speak in short sentences');
        break;
      case 'mobility':
        notes.push('Move slowly and breathe into each stretch');
        notes.push('Great for recovery days');
        break;
      case 'mixed':
        notes.push('Balance of strength and cardio - pace yourself');
        break;
    }

    if (level === 'beginner') {
      notes.push('Modify exercises as needed - form first!');
    }

    return notes;
  }

  /**
   * Progress an existing plan to the next week
   */
  progressPlan(plan: WorkoutPlan, feedback?: DailyFeedback[]): WorkoutPlan {
    const currentWeek = plan.weeks.length;
    const nextWeekNumber = currentWeek + 1;
    const isDeload = nextWeekNumber % 4 === 0 && plan.durationWeeks > 3;

    // Analyze feedback to adjust
    let adjustIntensity = 0; // -1 = decrease, 0 = maintain, 1 = increase
    if (feedback && feedback.length > 0) {
      const avgEnergy = feedback.reduce((sum, f) => sum + f.energy, 0) / feedback.length;
      const avgSoreness = feedback.reduce((sum, f) => sum + f.soreness, 0) / feedback.length;
      const avgEnjoyment = feedback.reduce((sum, f) => sum + f.enjoyment, 0) / feedback.length;

      if (avgEnergy <= 2 || avgSoreness <= 2) adjustIntensity = -1;
      else if (avgEnergy >= 4 && avgSoreness >= 4 && avgEnjoyment >= 4) adjustIntensity = 1;
    }

    // Create new week with progressed exercises
    const lastWeek = plan.weeks[plan.weeks.length - 1];
    const newDays: WorkoutDay[] = [];
    const progressionNotes: string[] = [];

    for (let d = 0; d < this.constraints.daysPerWeek; d++) {
      const lastDay = lastWeek.days[d];
      const focus = lastDay.focus;
      const dayName = lastDay.name;

      const progressedExercises: PlannedExercise[] = lastDay.exercises.map(ex => {
        const progressed = { ...ex };
        
        if (isDeload) {
          // Deload: reduce volume
          progressed.sets = Math.max(2, Math.floor(ex.sets * 0.6));
          if (progressed.durationMinutes) {
            progressed.durationMinutes = Math.max(10, Math.floor(ex.durationMinutes * 0.7));
          }
          progressed.rpe = Math.max(4, (ex.rpe || 6) - 1);
          return progressed;
        }

        // Apply progression rule
        if (ex.progression) {
          const rule = ex.progression;
          
          if (rule.type === 'double-progression' && rule.parameter === 'reps' && ex.reps) {
            // Double progression: add reps until cap, then add weight/set
            if (ex.reps < (rule.cap || 15)) {
              progressed.reps = ex.reps + rule.increment;
            } else {
              // At cap - add set or weight
              progressed.sets = ex.sets + 1;
              progressed.reps = Math.max(6, ex.reps - 2); // reset reps slightly
              progressionNotes.push(`${ex.name}: Added set, reset reps (double progression)`);
            }
          } else if (rule.type === 'linear' && rule.parameter === 'weight') {
            // Linear weight progression
            // Weight tracking would be in completed exercises
            progressionNotes.push(`${ex.name}: Aim to add ${rule.increment}kg this week`);
          } else if (rule.type === 'time-based' && rule.parameter === 'duration' && ex.durationMinutes) {
            const newDuration = Math.min(
              ex.durationMinutes + rule.increment,
              rule.cap || 60
            );
            if (newDuration > ex.durationMinutes) {
              progressed.durationMinutes = newDuration;
              progressionNotes.push(`${ex.name}: Extended to ${newDuration}min`);
            }
          } else if (rule.type === 'rpe-based' && rule.parameter === 'rpe') {
            const newRPE = Math.min((ex.rpe || 6) + rule.increment, rule.cap || 9);
            if (newRPE > (ex.rpe || 6)) {
              progressed.rpe = newRPE;
              progressionNotes.push(`${ex.name}: Target RPE ${newRPE}`);
            }
          }
        }

        // Apply feedback adjustment
        if (adjustIntensity === -1) {
          progressed.sets = Math.max(2, progressed.sets - 1);
          if (progressed.durationMinutes) {
            progressed.durationMinutes = Math.max(10, Math.floor(progressed.durationMinutes * 0.8));
          }
          progressed.rpe = Math.max(4, (progressed.rpe || 6) - 1);
        } else if (adjustIntensity === 1) {
          progressed.sets = progressed.sets + 1;
          if (progressed.durationMinutes) {
            progressed.durationMinutes = Math.min(60, progressed.durationMinutes + 5);
          }
        }

        return progressed;
      });

      const day: WorkoutDay = {
        day: d + 1,
        name: dayName,
        focus,
        exercises: progressedExercises,
        totalMinutes: progressedExercises.reduce((sum, e) => 
          sum + (e.durationMinutes || e.sets * (1 + e.restSeconds / 60)), 0
        ),
        estimatedBurn: 0,
        difficulty: this.getDifficultyLabel(progressedExercises),
        notes: this.generateDayNotes(focus, progressedExercises, this.userLevel),
      };

      day.estimatedBurn = this.calculateBurn(day);
      newDays.push(day);
    }

    const newWeek: WorkoutWeek = {
      weekNumber: nextWeekNumber,
      days: newDays,
      progressionNotes: [...new Set(progressionNotes)], // dedupe
      deload: isDeload,
    };

    return {
      ...plan,
      weeks: [...plan.weeks, newWeek],
      version: plan.version + 1,
    };
  }
}

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

export function generateWorkoutPlan(options: WorkoutGenerationOptions, weeks?: number): WorkoutPlan {
  const planner = new WorkoutPlanner(options);
  return planner.generatePlan(weeks || 4);
}

export function progressWorkoutPlan(
  plan: WorkoutPlan, 
  constraints: WorkoutConstraints, 
  profile: Profile,
  feedback?: DailyFeedback[]
): WorkoutPlan {
  const planner = new WorkoutPlanner({ constraints, profile, existingPlan: plan });
  return planner.progressPlan(plan, feedback);
}

export function getDailyWorkout(
  plan: WorkoutPlan, 
  date: string
): DailyWorkout | null {
  const startDate = new Date(dateKey(new Date(plan.createdAt)));
  const targetDate = new Date(date);
  const diffDays = Math.floor((targetDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return null;
  
  const weekNumber = Math.floor(diffDays / 7) + 1;
  const dayOfWeek = diffDays % 7;
  
  if (weekNumber > plan.weeks.length) return null;
  if (dayOfWeek >= plan.constraints.daysPerWeek) return null; // rest day
  
  const week = plan.weeks[weekNumber - 1];
  const day = week.days[dayOfWeek];
  
  return {
    date,
    dayNumber: dayOfWeek + 1,
    weekNumber,
    plan,
    day,
    completed: false,
  };
}

export function getTodaysWorkout(plan: WorkoutPlan): DailyWorkout | null {
  return getDailyWorkout(plan, dateKey());
}

// ============================================================================
// DEFAULT CONSTRAINTS GENERATOR
// ============================================================================

export function getDefaultConstraints(profile: Profile): WorkoutConstraints {
  // Base on activity level and goal
  let daysPerWeek = 3;
  let minutesPerSession = 30;
  let focus: WorkoutFocus = 'mixed';
  
  if (profile.activity === 'sedentary') {
    daysPerWeek = 3;
    minutesPerSession = 20;
  } else if (profile.activity === 'light') {
    daysPerWeek = 3;
    minutesPerSession = 30;
  } else if (profile.activity === 'moderate') {
    daysPerWeek = 4;
    minutesPerSession = 40;
  } else if (profile.activity === 'active') {
    daysPerWeek = 5;
    minutesPerSession = 45;
  } else {
    daysPerWeek = 6;
    minutesPerSession = 50;
  }

  if (profile.goal === 'lose') {
    focus = 'mixed'; // cardio + strength
    minutesPerSession = Math.min(minutesPerSession + 10, 60);
  } else if (profile.goal === 'gain') {
    focus = 'strength';
    daysPerWeek = Math.max(daysPerWeek, 4);
  }

  return {
    daysPerWeek,
    minutesPerSession,
    equipment: 'none', // default to no equipment
    preferences: [],
    focus,
  };
}