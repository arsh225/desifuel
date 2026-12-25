'use client';

import { useCallback, useState, useMemo } from 'react';
import { useStore } from '@/store';
import { useFoodDatabase } from '@/hooks/useFoodDatabase';
import { useAIWorkout } from '@/hooks/useAIWorkout';
import { UnifiedResponse, UnifiedContext } from '@/types';
import { UnifiedAIAssistant } from '@/lib/ai-unified';
import { totals, dateKey } from '@/store';

export interface UseUnifiedAIReturn {
  query: (text: string) => Promise<UnifiedResponse>;
  loading: boolean;
  error: string | null;
  lastResponse: UnifiedResponse | null;
  clear: () => void;
}

export function useUnifiedAI(): UseUnifiedAIReturn {
  const { profile, logs, getDay } = useStore();
  const { database } = useFoodDatabase();
  const { plan: currentPlan, todaysWorkout } = useAIWorkout();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResponse, setLastResponse] = useState<UnifiedResponse | null>(null);

  const today = dateKey();
  const day = getDay(today);
  const t = totals(day);

  // Build context for the AI
  const context = useMemo((): UnifiedContext => ({
    profile,
    foodDatabase: database,
    currentPlan,
    todaysWorkout,
    todaysNutrition: {
      kcal: t.kcal,
      protein: t.protein,
      carbs: t.carbs,
      fat: t.fat,
      waterMl: day.waterMl,
    },
    date: today,
  }), [profile, database, currentPlan, todaysWorkout, t.kcal, t.protein, t.carbs, t.fat, day.waterMl, today]);

  const ai = useMemo(() => new UnifiedAIAssistant(context), [context]);

  const query = useCallback(async (text: string): Promise<UnifiedResponse> => {
    if (!text.trim()) {
      setError('Please enter a question');
      return { type: 'general', text: '', actions: [] };
    }

    setLoading(true);
    setError(null);

    try {
      const response = await ai.processQuery(text);
      setLastResponse(response);
      return response;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to process query';
      setError(message);
      return { type: 'general', text: `Error: ${message}`, actions: [] };
    } finally {
      setLoading(false);
    }
  }, [ai]);

  const clear = useCallback(() => {
    setLastResponse(null);
    setError(null);
  }, []);

  return { query, loading, error, lastResponse, clear };
}

// Hook for the chat interface component
export function useAIChat() {
  const { query, loading, error, lastResponse, clear } = useUnifiedAI();
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string; response?: UnifiedResponse }[]>([]);
  const [input, setInput] = useState('');

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;
    
    const userMessage = text;
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setInput('');
    
    const response = await query(text);
    
    setMessages(prev => [...prev, { role: 'assistant', content: response.text, response }]);
  }, [query]);

  return {
    messages,
    input,
    setInput,
    sendMessage,
    loading,
    error,
    lastResponse,
    clear: () => { clear(); setMessages([]); },
  };
}