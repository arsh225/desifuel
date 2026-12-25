'use client';

import { useCallback, useEffect, useState } from 'react';
import { useStore } from '@/store';
import { WorkoutConstraints, WorkoutPlan, DailyWorkout, DailyFeedback } from '@/types';
import { 
  generateWorkoutPlan, 
  progressWorkoutPlan, 
  getTodaysWorkout,
  getDefaultConstraints,
  WorkoutGenerationOptions,
} from '@/lib/ai-workout';

export interface AIWorkoutState {
  plan: WorkoutPlan | null;
  todaysWorkout: DailyWorkout | null;
  loading: boolean;
  error: string | null;
  generating: boolean;
  progressing: boolean;
}

export interface AIWorkoutActions {
  generatePlan: (constraints?: Partial<WorkoutConstraints>) => Promise<void>;
  progressPlan: (feedback?: DailyFeedback[]) => Promise<void>;
  refreshTodaysWorkout: () => void;
  clearPlan: () => void;
  setPlan: (plan: WorkoutPlan) => void;
}

export type UseAIWorkoutReturn = AIWorkoutState & AIWorkoutActions;

const PLAN_STORAGE_KEY = 'desifuel.workout.plan.v1';

export function useAIWorkout(): UseAIWorkoutReturn {
  const { profile } = useStore();
  const [plan, setPlanState] = useState<WorkoutPlan | null>(null);
  const [todaysWorkout, setTodaysWorkout] = useState<DailyWorkout | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [progressing, setProgressing] = useState(false);

  // Load persisted plan on mount
  const loadPersistedPlan = useCallback(async () => {
    try {
      const { default: AsyncStorage } = await import('@react-native-async-storage/async-storage');
      const stored = await AsyncStorage.getItem(PLAN_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setPlanState(parsed);
        const today = getTodaysWorkout(parsed);
        setTodaysWorkout(today);
      }
    } catch (e) {
      console.warn('[AIWorkout] Failed to load persisted plan:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is only set after awaiting storage
    loadPersistedPlan();
  }, [loadPersistedPlan]);

  // Persist plan
  const persistPlan = useCallback(async (p: WorkoutPlan) => {
    try {
      const { default: AsyncStorage } = await import('@react-native-async-storage/async-storage');
      await AsyncStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(p));
    } catch (e) {
      console.warn('[AIWorkout] Failed to persist plan:', e);
    }
  }, []);

  const generatePlan = useCallback(async (constraintsOverride?: Partial<WorkoutConstraints>) => {
    if (!profile) {
      setError('Complete onboarding first');
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const baseConstraints = getDefaultConstraints(profile);
      const constraints: WorkoutConstraints = {
        ...baseConstraints,
        ...constraintsOverride,
      };

      const options: WorkoutGenerationOptions = {
        constraints,
        profile,
      };

      const newPlan = generateWorkoutPlan(options, 4); // 4 weeks default
      setPlanState(newPlan);
      await persistPlan(newPlan);
      
      const today = getTodaysWorkout(newPlan);
      setTodaysWorkout(today);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate plan');
    } finally {
      setGenerating(false);
    }
  }, [profile, persistPlan]);

  const progressPlan = useCallback(async (feedback?: DailyFeedback[]) => {
    if (!plan || !profile) {
      setError('No active plan to progress');
      return;
    }

    setProgressing(true);
    setError(null);

    try {
      const constraints = plan.constraints;
      const progressed = progressWorkoutPlan(plan, constraints, profile, feedback);
      setPlanState(progressed);
      await persistPlan(progressed);
      
      const today = getTodaysWorkout(progressed);
      setTodaysWorkout(today);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to progress plan');
    } finally {
      setProgressing(false);
    }
  }, [plan, profile, persistPlan]);

  const refreshTodaysWorkout = useCallback(() => {
    if (plan) {
      const today = getTodaysWorkout(plan);
      setTodaysWorkout(today);
    }
  }, [plan]);

  const clearPlan = useCallback(async () => {
    setPlanState(null);
    setTodaysWorkout(null);
    try {
      const { default: AsyncStorage } = await import('@react-native-async-storage/async-storage');
      await AsyncStorage.removeItem(PLAN_STORAGE_KEY);
    } catch (e) {
      console.warn('[AIWorkout] Failed to clear plan:', e);
    }
  }, []);

  const setPlan = useCallback(async (newPlan: WorkoutPlan) => {
    setPlanState(newPlan);
    await persistPlan(newPlan);
    const today = getTodaysWorkout(newPlan);
    setTodaysWorkout(today);
  }, [persistPlan]);

  return {
    plan,
    todaysWorkout,
    loading,
    error,
    generating,
    progressing,
    generatePlan,
    progressPlan,
    refreshTodaysWorkout,
    clearPlan,
    setPlan,
  };
}

// Hook for the AI Workout Input component (similar to useAIInput)
export function useAIWorkoutInput() {
  const { profile } = useStore();
  const [constraints, setConstraints] = useState<Partial<WorkoutConstraints>>({});
  const [step, setStep] = useState<'goals' | 'schedule' | 'equipment' | 'preferences' | 'review'>('goals');
  const [focus, setFocus] = useState<'strength' | 'cardio' | 'mobility' | 'mixed'>('mixed');

  const updateConstraints = useCallback((patch: Partial<WorkoutConstraints>) => {
    setConstraints(prev => ({ ...prev, ...patch }));
  }, []);

  const nextStep = useCallback(() => {
    const steps: typeof step[] = ['goals', 'schedule', 'equipment', 'preferences', 'review'];
    const currentIndex = steps.indexOf(step);
    if (currentIndex < steps.length - 1) {
      setStep(steps[currentIndex + 1]);
    }
  }, [step]);

  const prevStep = useCallback(() => {
    const steps: typeof step[] = ['goals', 'schedule', 'equipment', 'preferences', 'review'];
    const currentIndex = steps.indexOf(step);
    if (currentIndex > 0) {
      setStep(steps[currentIndex - 1]);
    }
  }, [step]);

  const reset = useCallback(() => {
    setConstraints({});
    setStep('goals');
    setFocus('mixed');
  }, []);

  return {
    constraints,
    setConstraints: updateConstraints,
    step,
    setStep,
    focus,
    setFocus,
    nextStep,
    prevStep,
    reset,
    profile,
  };
}