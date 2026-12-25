'use client';

import { useCallback, useState } from 'react';
import { useFoodDatabase } from './useFoodDatabase';
import { NutritionEstimate } from '@/types';
import { useStore } from '@/store';

export interface AIParseResult {
  estimate: NutritionEstimate | null;
  /** The dish list has loaded, so parse can run. */
  ready: boolean;
  loading: boolean;
  error: string | null;
  parse: (description: string) => Promise<void>;
  clear: () => void;
  applyToLog: (meal: string, date: string) => void;
}

export function useAINutrition(): AIParseResult {
  const { database } = useFoodDatabase();
  const { profile } = useStore();
  const [estimate, setEstimate] = useState<NutritionEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parse = useCallback(async (description: string) => {
    if (!description.trim()) {
      setError('Please enter a description');
      return;
    }
    if (!database) {
      setError('Food database not loaded');
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      const { estimateNutrition } = await import('@/lib/ai-nutrition');
      const userDiet = profile?.diet === 'eggetarian' ? 'egg' : (profile?.diet ?? 'veg');
      const result = await estimateNutrition(description, database, userDiet);
      if (!result.ingredientBreakdown.length) throw new Error('No food found in that description');
      setEstimate(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse description');
      setEstimate(null);
    } finally {
      setLoading(false);
    }
  }, [database, profile]);

  const clear = useCallback(() => {
    setEstimate(null);
    setError(null);
  }, []);

  const applyToLog = useCallback((meal: string, date: string) => {
    if (!estimate) return;
    
    // For now, we log the first ingredient's primary food
    // In a full implementation, this would log all ingredients
    const mainIngredient = estimate.ingredientBreakdown[0];
    if (!mainIngredient) return;

    // Find the food in database
    // This is a simplified version - full implementation would log all ingredients
    console.log('[AINutrition] Would log to meal:', meal, 'estimate:', estimate);
    
    // For now, just show success
    // The actual logging would need to be implemented in the store
  }, [estimate]);

  return {
    estimate,
    ready: !!database,
    loading,
    error,
    parse,
    clear,
    applyToLog,
  };
}

// Hook for the AI input component in add-food screen
export function useAIInput() {
  const { database } = useFoodDatabase();
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Generate suggestions based on input
  // In a full implementation, this would use the database to suggest foods
  const updateInput = (value: string) => {
    setInput(value);
    if (value.length > 2) {
      // Simple suggestion logic - in reality would use fuzzy search
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  return {
    input,
    setInput: updateInput,
    suggestions,
    showSuggestions,
    setShowSuggestions,
  };
}