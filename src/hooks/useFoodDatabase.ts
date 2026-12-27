'use client';

import { useEffect, useState } from 'react';
import { z } from 'zod';
import { FoodItem, ServingVariant } from '@/types';

// Import the JSON data directly (bundled by Metro)
import foodData from '@/data/foods.json';

// Zod schema for validation
const ServingVariantSchema = z.object({
  label: z.string(),
  grams: z.number().positive(),
  commonName: z.string().optional(),
});

const FoodItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  aliases: z.array(z.string()).optional(),
  category: z.string(),
  diet: z.enum(['veg', 'egg', 'nonveg', 'vegan']),
  kcal: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  fiber: z.number().nonnegative(),
  servingVariants: z.array(ServingVariantSchema).min(1),
  servingLabel: z.string(),
  servingGrams: z.number().positive(),
  source: z.string().optional(),
  regions: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  prepNote: z.string().optional(),
});

const FoodDatabaseSchema = z.array(FoodItemSchema);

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

let cachedDatabase: FoodDatabase | null = null;
let loadPromise: Promise<FoodDatabase> | null = null;

export async function loadFoodDatabase(): Promise<FoodDatabase> {
  if (cachedDatabase) return cachedDatabase;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      // The list is part of the app, so it is checked in development and by `npm test`, not on every start of a phone
      const parsed = __DEV__ ? FoodDatabaseSchema.parse(foodData) : (foodData as FoodItem[]);

      // Build indices
      const byId = new Map<string, FoodItem>();
      const byCategory = new Map<string, FoodItem[]>();
      const categories = new Set<string>();
      const byDiet: Record<string, number> = { veg: 0, egg: 0, nonveg: 0, vegan: 0 };

      for (const item of parsed) {
        byId.set(item.id, item);
        
        if (!byCategory.has(item.category)) {
          byCategory.set(item.category, []);
        }
        byCategory.get(item.category)!.push(item);
        categories.add(item.category);
        
        byDiet[item.diet] = (byDiet[item.diet] || 0) + 1;
      }

      const db: FoodDatabase = {
        items: parsed,
        byId,
        byCategory,
        categories: Array.from(categories).sort(),
        stats: {
          total: parsed.length,
          byCategory: Object.fromEntries(
            Array.from(byCategory.entries()).map(([cat, items]) => [cat, items.length])
          ),
          byDiet,
        },
      };

      cachedDatabase = db;
      return db;
    } catch (error) {
      console.error('[FoodDatabase] Failed to load:', error);
      // Return empty database as fallback
      return {
        items: [],
        byId: new Map(),
        byCategory: new Map(),
        categories: [],
        stats: { total: 0, byCategory: {}, byDiet: { veg: 0, egg: 0, nonveg: 0, vegan: 0 } },
      };
    }
  })();

  return loadPromise;
}

export function useFoodDatabase() {
  const [database, setDatabase] = useState<FoodDatabase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;
    loadFoodDatabase()
      .then((db) => {
        if (mounted) {
          setDatabase(db);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err);
          setLoading(false);
        }
      });
    return () => { mounted = false; };
  }, []);

  return { database, loading, error };
}

// Helper functions for common queries
export function findFood(db: FoodDatabase | null, id: string): FoodItem | undefined {
  return db?.byId.get(id);
}

export function findFoodsByCategory(db: FoodDatabase | null, category: string): FoodItem[] {
  return db?.byCategory.get(category) ?? [];
}

export function findFoodsByDiet(db: FoodDatabase | null, diet: FoodItem['diet']): FoodItem[] {
  return db?.items.filter((f) => f.diet === diet) ?? [];
}

export function searchFoods(db: FoodDatabase | null, query: string): FoodItem[] {
  if (!db || !query.trim()) return [];
  const q = query.toLowerCase().trim();
  return db.items.filter((f) =>
    f.name.toLowerCase().includes(q) ||
    f.category.toLowerCase().includes(q) ||
    f.tags?.some(t => t.toLowerCase().includes(q)) ||
    f.regions?.some(r => r.toLowerCase().includes(q))
  );
}

export function getFoodStats(db: FoodDatabase | null) {
  return db?.stats ?? { total: 0, byCategory: {}, byDiet: { veg: 0, egg: 0, nonveg: 0, vegan: 0 } };
}

// Clear cache (useful for testing or hot reload)
export function clearFoodDatabaseCache() {
  cachedDatabase = null;
  loadPromise = null;
}